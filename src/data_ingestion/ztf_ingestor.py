"""ZTF ingestion connector scaffolding."""

from __future__ import annotations

import logging
from pathlib import Path
from typing import Any, Iterable

from astropy.io import ascii
from .base import BaseIngestor
from .schemas import ZTFRecord

logger = logging.getLogger(__name__)


class ZTFIngestor(BaseIngestor):
    """Ingests alert packets and imagery metadata from ZTF."""

    record_model = ZTFRecord

    DEFAULT_IRSA_URL = "https://irsa.ipac.caltech.edu/ibe/search/ztf/products/sci"

    def fetch(
        self,
        limit: int = 10,
        ra: float | None = None,
        dec: float | None = None,
        radius: float | None = None,
        filters: list[str] | None = None,
        mjd_range: tuple[float, float] | None = None,
        **_: Any,
    ) -> Iterable[dict[str, Any]]:
        logger.debug("Fetching ZTF records with limit=%d", limit)
        records = self._fetch_from_irsa(
            limit=limit,
            ra=ra,
            dec=dec,
            radius=radius,
            filters=filters,
            mjd_range=mjd_range,
        )
        if records:
            logger.info("Fetched %d ZTF records via IRSA", len(records))
            return records

        logger.warning("No ZTF records found via IRSA.")
        return []

    def _fetch_from_irsa(
        self,
        limit: int,
        ra: float | None,
        dec: float | None,
        radius: float | None,
        filters: list[str] | None,
        mjd_range: tuple[float, float] | None,
    ) -> list[dict[str, Any]]:
        irsa_cfg: dict[str, Any] = self.config.get("irsa", {})
        base_url: str = irsa_cfg.get("base_url", self.DEFAULT_IRSA_URL)
        timeout: int = irsa_cfg.get("timeout", 30)
        cone_defaults: dict[str, Any] = irsa_cfg.get("cone_search", {})

        ra = ra if ra is not None else cone_defaults.get("ra")
        dec = dec if dec is not None else cone_defaults.get("dec")
        radius = radius if radius is not None else cone_defaults.get("radius", 0.1)

        if ra is None or dec is None:
            logger.warning("IRSA cone search requires ra and dec; provide them via config or fetch params")
            return []

        filters = filters or irsa_cfg.get("filters") or [None]
        
        # Image API uses SIZE (width, height) instead of radius
        # We'll use radius * 2 as a rough approximation for width/height
        size_deg = radius * 2 if radius else 0.01

        params_template: dict[str, Any] = {
            "POS": f"{ra},{dec}", # Comma separated for Image API
            "SIZE": f"{size_deg}",
            "CT": "ipac_table",
            "COLUMNS": "ra,dec,filtercode,pid,obsjd",
        }

        # mjd_range is not directly supported by Image API in the same way as Light Curve API
        # We would need to use WHERE clause, but for now we'll skip it to keep it simple
        # as per the plan.

        records: list[dict[str, Any]] = []
        seen: set[tuple[str, float]] = set()

        for filter_code in filters:
            params = params_template.copy()
            if filter_code:
                # Image API uses SQL-like WHERE clause for filtering
                params["WHERE"] = f"filtercode='{filter_code}'"

            try:
                response = self.session.get(base_url, params=params, timeout=timeout)
                response.raise_for_status()
            except Exception as exc:  # pragma: no cover - network dependent
                logger.warning("IRSA request failed (filter=%s): %s", filter_code or "all", exc)
                continue

            # Parse IPAC table using astropy
            try:
                # The Image API returns an IPAC table directly in the response text
                table = ascii.read(response.text, format="ipac")
                entries = self._extract_irsa_entries(table)
            except Exception as exc:
                logger.warning("Failed to parse IRSA response (filter=%s): %s", filter_code or "all", exc)
                continue

            if not entries:
                logger.debug("No entries returned from IRSA for filter=%s", filter_code or "all")
                continue

            for entry in entries:
                record = self._normalise_irsa_entry(entry, filter_hint=filter_code)
                if record is None:
                    continue
                key = (record["object_id"], record["mjd"])
                if key in seen:
                    continue
                seen.add(key)
                records.append(record)
                if len(records) >= limit:
                    break
            if len(records) >= limit:
                break

        return records

    def _extract_irsa_entries(self, table: Any) -> list[dict[str, Any]]:
        # Convert astropy table to list of dicts with native Python types
        if table:
            entries = []
            for row in table:
                entry = {}
                for col in table.colnames:
                    val = row[col]
                    if hasattr(val, "item"):
                        val = val.item()
                    entry[col] = val
                entries.append(entry)
            return entries
        return []

    def _normalise_irsa_entry(self, entry: dict[str, Any], filter_hint: str | None) -> dict[str, Any] | None:
        # Image API returns: pid, ra, dec, filtercode, obsjd
        
        # Map pid to object_id
        object_id = _get_first(entry, "pid", "oid", "objectId", "object_id", "ztf_object_id", "sourceid")
        if object_id is None:
            return None

        ra = _coerce_float(_get_first(entry, "ra", "RA", "ra_mean"))
        dec = _coerce_float(_get_first(entry, "dec", "Dec", "DEC", "dec_mean"))
        
        # Calculate MJD from obsjd (JD)
        # MJD = JD - 2400000.5
        obsjd = _coerce_float(_get_first(entry, "obsjd", "jd", "JD"))
        mjd = obsjd - 2400000.5 if obsjd is not None else None
        
        # Fallback to other MJD fields if obsjd is missing
        if mjd is None:
            mjd = _extract_mjd(entry)

        # Image API does not return magnitude (mag_psf)
        mag_psf = None 

        if ra is None or dec is None or mjd is None:
            return None

        filter_code = _fid_to_filter(_get_first(entry, "filtercode", "fid", "filter", "band"))
        if filter_code == "unknown" and filter_hint:
            filter_code = filter_hint

        return {
            "object_id": str(object_id),
            "ra": ra,
            "dec": dec,
            "mjd": mjd,
            "mag_psf": mag_psf,
            "filter": filter_code,
            "irsa_payload": entry,
        }


def _get_first(entry: dict[str, Any], *keys: str) -> Any:
    for key in keys:
        if key in entry and entry[key] not in (None, ""):
            return entry[key]
        lowered = key.lower()
        for candidate_key in entry.keys():
            if candidate_key.lower() == lowered and entry[candidate_key] not in (None, ""):
                return entry[candidate_key]
    return None


def _coerce_float(value: Any) -> float | None:
    try:
        if value is None:
            return None
        return float(value)
    except (TypeError, ValueError):
        return None


def _extract_mjd(entry: dict[str, Any]) -> float | None:
    direct = _coerce_float(_get_first(entry, "mjd", "mjdobs", "obs_mjd"))
    if direct is not None:
        return direct

    hjd = _coerce_float(_get_first(entry, "hjd", "hmjd", "HJD"))
    if hjd is not None:
        return hjd - 2400000.5

    jd = _coerce_float(_get_first(entry, "jd", "JD"))
    if jd is not None:
        return jd - 2400000.5

    return None


def _fid_to_filter(fid: Any) -> str:
    mapping = {
        1: "g",
        2: "r",
        3: "i",
        3: "i",
        "zg": "g",
        "zr": "r",
        "zi": "i",
        "g": "g",
        "r": "r",
        "i": "i",
    }
    return mapping.get(fid, "unknown")


def create_ztf_ingestor(output_dir: Path, config: dict[str, Any]) -> ZTFIngestor:
    return ZTFIngestor(source_name="ztf", output_dir=output_dir, config=config)
