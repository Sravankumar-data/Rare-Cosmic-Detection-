"""TESS light-curve ingestion connector using the MAST CAOM invoke API."""

from __future__ import annotations

import logging
import math
import json
from io import BytesIO
from pathlib import Path
from typing import Any, Iterable, Sequence

import numpy as np
from astropy.io import fits

from .base import BaseIngestor
from .schemas import TESSRecord

logger = logging.getLogger(__name__)


class TESSIngestor(BaseIngestor):
    """Ingests light-curve segments from TESS archives."""

    record_model = TESSRecord

    def fetch(self, limit: int = 5, **_: Any) -> Iterable[dict[str, Any]]:
        logger.debug("Fetching TESS records with limit=%d", limit)
        records = self._fetch_from_mast(limit)
        if records:
            logger.info("Fetched %d TESS light curves via MAST", len(records))
            return records

        logger.warning("No TESS records found via MAST.")
        return []

    # ------------------------------------------------------------------
    # Internal helpers
    # ------------------------------------------------------------------

    def _fetch_from_mast(self, limit: int) -> list[dict[str, Any]]:
        invoke_url = self.config.get("invoke_url")
        observation_service = self.config.get("observation_service")
        product_service = self.config.get("product_service")
        download_url = self.config.get("download_url")
        if not (invoke_url and observation_service and product_service and download_url):
            logger.debug("TESS API configuration incomplete; skipping live fetch")
            return []

        headers = self.get_auth_header()
        payload = self._build_observation_request(limit)

        try:
            observation_response = self._invoke_service(
                invoke_url,
                observation_service,
                payload,
                headers,
            )
        except Exception as exc:  # pragma: no cover - network dependent
            logger.warning("TESS CAOM observations query failed: %s", exc)
            return []

    
        observations = self._extract_observations(observation_response)
        if not observations:
            return []

        lightcurve_cfg = self.config.get("lightcurve", {})
        flux_columns = lightcurve_cfg.get("flux_columns", ["PDCSAP_FLUX", "SAP_FLUX"])
        time_column = lightcurve_cfg.get("time_column", "TIME")
        max_points = int(lightcurve_cfg.get("max_points", 500))

        records: list[dict[str, Any]] = []
        for entry in observations:
            if len(records) >= limit:
                break
            obsid = _get_first(entry, "obsid", "obsId", "obsID")
            if obsid is None:
                continue
            product = self._select_product(
                invoke_url,
                product_service,
                headers,
                obsid,
            )
            if product is None:
                continue
            record = self._download_and_parse_lightcurve(
                download_url,
                headers,
                entry,
                product,
                time_column,
                flux_columns,
                max_points,
            )
            if record is not None:
                records.append(record)

        return records

    def _build_observation_request(self, limit: int) -> dict[str, Any]:
        query_cfg = dict(self.config.get("query", {}))
        params: dict[str, Any] = {}
        pagesize = int(query_cfg.pop("pagesize", limit or 20))
        if limit:
            pagesize = max(pagesize, limit)
        params["pagesize"] = pagesize

        columns = query_cfg.pop("columns", None)
        if columns:
            # MAST API expects columns as comma-separated string, not list
            if isinstance(columns, list):
                columns = ",".join(columns)
            params["columns"] = columns

        filters_cfg = query_cfg.pop("filters", {})
        filters = _build_filter_list(filters_cfg)
        if filters:
            params["filters"] = filters

        for key, value in query_cfg.items():
            params[key] = value

        return params

    def _invoke_service(
        self,
        url: str,
        service: str,
        params: dict[str, Any],
        auth_headers: dict[str, str],
    ) -> Any:
        payload = _build_invoke_payload(service, params)
        # MAST API expects 'request' parameter with JSON string
        data = {"request": json.dumps(payload)}
        
        headers = auth_headers or {}
        # Note: requests sets Content-Type to application/x-www-form-urlencoded automatically when using 'data'
        
        response = self.session.post(url, data=data, headers=headers, timeout=120)
        response.raise_for_status()
        return response.json()

    def _select_product(
        self,
        invoke_url: str,
        product_service: str,
        headers: dict[str, str],
        obsid: Any,
    ) -> dict[str, Any] | None:
        params = {"obsid": obsid}
        try:
            payload = self._invoke_service(
                invoke_url,
                product_service,
                params,
                headers,
            )
        except Exception as exc:  # pragma: no cover - network dependent
            logger.warning("Failed to fetch TESS products for obsid=%s: %s", obsid, exc)
            return None

        products = self._extract_products(payload)
        if not products:
            return None

        for product in products:
            product_type = str(product.get("productType", "")).lower()
            subgroup = str(product.get("productSubGroupDescription", "")).lower()
            description = str(product.get("description", "")).lower()
            if (
                "timeseries" in product_type
                or "timeseries" in subgroup
                or "lightcurve" in product_type
                or "lightcurve" in subgroup
                or "light curve" in description
                or product_type == "science"
            ):
                return product

        return products[0]

    def _download_and_parse_lightcurve(
        self,
        download_url: str,
        headers: dict[str, str],
        observation: dict[str, Any],
        product: dict[str, Any],
        time_column: str,
        flux_columns: Sequence[str],
        max_points: int,
    ) -> dict[str, Any] | None:
        data_uri = _get_first(product, "dataURI", "data_uri", "uri")
        if data_uri is None:
            return None

        params = {"uri": data_uri}
        try:
            response = self.session.get(download_url, params=params, headers=headers, timeout=120)
            response.raise_for_status()
        except Exception as exc:  # pragma: no cover - network dependent
            logger.warning("Failed to download TESS product %s: %s", data_uri, exc)
            return None

        try:
            with fits.open(BytesIO(response.content), memmap=False) as hdulist:
                if len(hdulist) < 2:
                    return None
                table = hdulist[1].data
                if table is None:
                    return None
                time = _extract_column(table, time_column)
                flux = _select_flux_column(table, flux_columns)
        except Exception as exc:  # pragma: no cover - requires astropy
            logger.warning("Failed to parse TESS FITS payload %s: %s", data_uri, exc)
            return None

        if time is None or flux is None:
            return None

        finite_mask = np.isfinite(time) & np.isfinite(flux)
        time = time[finite_mask]
        flux = flux[finite_mask]

        if len(time) == 0 or len(flux) == 0:
            return None

        if max_points and len(time) > max_points:
            step = max(1, math.floor(len(time) / max_points))
            time = time[::step][:max_points]
            flux = flux[::step][:max_points]

        tic_id, sector, cadence = _derive_metadata(observation, product)

        return {
            "tic_id": tic_id or "TIC_UNKNOWN",
            "sector": sector or 0,
            "cadence": cadence or "unknown",
            "time": time.astype(float).tolist(),
            "flux": flux.astype(float).tolist(),
            "mast_obsid": observation.get("obsid"),
            "mast_data_uri": data_uri,
        }

    def _extract_observations(self, payload: Any) -> list[dict[str, Any]]:
        if isinstance(payload, list):
            return [item for item in payload if isinstance(item, dict)]

        if isinstance(payload, dict):
            for key in ("data", "Data", "items", "results"):
                value = payload.get(key)
                if isinstance(value, list):
                    return [item for item in value if isinstance(item, dict)]
        return []

    def _extract_products(self, payload: Any) -> list[dict[str, Any]]:
        if isinstance(payload, list):
            return [item for item in payload if isinstance(item, dict)]
        if isinstance(payload, dict):
            for key in ("data", "Data", "items", "results"):
                value = payload.get(key)
                if isinstance(value, list):
                    return [item for item in value if isinstance(item, dict)]
        return []


def create_tess_ingestor(output_dir: Path, config: dict[str, Any]) -> TESSIngestor:
    return TESSIngestor(source_name="tess", output_dir=output_dir, config=config)


def _build_filter_list(filters_cfg: dict[str, Any]) -> list[dict[str, Any]]:
    filters: list[dict[str, Any]] = []
    for name, values in filters_cfg.items():
        if values is None:
            continue
        value_list = values if isinstance(values, list) else [values]
        filters.append(
            {
                "paramName": name,
                "values": value_list,
            }
        )
    return filters


def _extract_column(table: Any, column: str) -> np.ndarray | None:
    if hasattr(table, "columns") and column in table.columns.names:
        data = table[column]
        return np.asarray(data, dtype=float)
    if hasattr(table, "names") and column in table.names:  # type: ignore[attr-defined]
        return np.asarray(table[column], dtype=float)
    return None


def _select_flux_column(table: Any, candidates: Sequence[str]) -> np.ndarray | None:
    for column in candidates:
        values = _extract_column(table, column)
        if values is not None:
            return values
    return None


def _derive_metadata(observation: dict[str, Any], product: dict[str, Any]) -> tuple[str | None, int | None, str | None]:
    tic_id = _get_first(observation, "target_name", "targetName", "tic_id", "ticId")
    filename = _get_first(product, "productFilename", "product_name", "filename")
    sector = _try_parse_sector(filename) or _coerce_int(_get_first(observation, "sequence_number", "sequenceNumber"))
    cadence = _infer_cadence(filename)
    if tic_id is None and filename:
        tic_id = _extract_tic_from_filename(filename)
    if tic_id is not None:
        tic_str = str(tic_id).replace(" ", "").upper()
        if tic_str.startswith("TIC"):
            tic_id = "TIC" + tic_str[3:]
        else:
            tic_id = f"TIC{tic_str}"
    return tic_id, sector, cadence


def _try_parse_sector(filename: str | None) -> int | None:
    if not filename:
        return None
    parts = filename.split("-")
    for part in parts:
        if part.startswith("s") and len(part) == 5 and part[1:].isdigit():
            try:
                return int(part[1:])
            except ValueError:  # pragma: no cover - defensive
                continue
    return None


def _infer_cadence(filename: str | None) -> str | None:
    if not filename:
        return None
    if "_lc" in filename:
        if "-s_lc" in filename:
            return "short"
        if "-l_lc" in filename:
            return "long"
        return "lightcurve"
    if "fast" in filename.lower():
        return "fast"
    return None


def _extract_tic_from_filename(filename: str | None) -> str | None:
    if not filename:
        return None
    parts = filename.split("-")
    for part in parts:
        if part.isdigit() and len(part) >= 7:
            return f"TIC{int(part)}"
    return None


def _coerce_int(value: Any) -> int | None:
    try:
        if value is None:
            return None
        return int(value)
    except (TypeError, ValueError):
        return None


def _get_first(entry: dict[str, Any], *keys: str) -> Any:
    for key in keys:
        if key in entry and entry[key] not in (None, ""):
            return entry[key]
        lowered = key.lower()
        for candidate_key in entry.keys():
            if candidate_key.lower() == lowered and entry[candidate_key] not in (None, ""):
                return entry[candidate_key]
    return None


def _build_invoke_payload(service: str, params: dict[str, Any]) -> dict[str, Any]:
    payload: dict[str, Any] = {
        "service": service,
        "format": "json",
        "params": params,
    }
    return payload
