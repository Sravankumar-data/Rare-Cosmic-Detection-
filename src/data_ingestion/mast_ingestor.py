"""MAST metadata ingestion connector scaffolding."""

from __future__ import annotations

import logging
from pathlib import Path
from typing import Any, Iterable

from .base import BaseIngestor
from .schemas import MASTRecord

logger = logging.getLogger(__name__)


class MASTIngestor(BaseIngestor):
    """Ingests metadata entries from the MAST archive."""

    record_model = MASTRecord

    def fetch(self, limit: int = 20, **_: Any) -> Iterable[dict[str, Any]]:
        logger.debug("Fetching MAST records with limit=%d", limit)
        
        invoke_url = self.config.get("invoke_url")
        service = self.config.get("service")
        
        if not (invoke_url and service):
            logger.debug("MAST API configuration incomplete; skipping live fetch")
            return []

        headers = self.get_auth_header()
        
        # Build query params
        query_cfg = self.config.get("query", {})
        params = {
            "pagesize": limit,
            "columns": query_cfg.get("columns", "*"),
        }
        
        # Handle filters
        filters_cfg = query_cfg.get("filters", {})
        filters = []
        for name, values in filters_cfg.items():
            if values:
                filters.append({
                    "paramName": name,
                    "values": values if isinstance(values, list) else [values]
                })
        if filters:
            params["filters"] = filters

        try:
            response = self._invoke_service(invoke_url, service, params, headers)
            records = response.get("data", [])
            if records:
                logger.info("Fetched %d MAST records from API", len(records))
                return [self._normalise_record(r) for r in records[:limit]]
        except Exception as exc:
            logger.warning("MAST API fetch failed: %s", exc)
            
        return []

    def _invoke_service(
        self,
        url: str,
        service: str,
        params: dict[str, Any],
        auth_headers: dict[str, str],
    ) -> Any:
        import json
        payload = {
            "service": service,
            "format": "json",
            "params": params,
        }
        # MAST API expects 'request' parameter with JSON string
        data = {"request": json.dumps(payload)}
        headers = auth_headers or {}
        
        response = self.session.post(url, data=data, headers=headers, timeout=60)
        response.raise_for_status()
        return response.json()

    def _normalise_record(self, entry: dict[str, Any]) -> dict[str, Any]:
        # Map API fields to MASTRecord schema
        return {
            "observation_id": str(entry.get("obsid", "unknown")),
            "instrument": entry.get("instrument_name", "unknown"),
            "target": entry.get("target_name", "unknown"),
            "exposure_time": float(entry.get("t_exptime", 0.0)),
            "spectral_range": self._parse_spectral_range(entry.get("wavelength_region")),
        }

    def _parse_spectral_range(self, region: str | None) -> list[float]:
        if not region:
            return []
        try:
            # Format usually "min max" or similar
            parts = str(region).split()
            if len(parts) >= 2:
                return [float(parts[0]), float(parts[1])]
        except (ValueError, TypeError):
            pass
        return []


def create_mast_ingestor(output_dir: Path, config: dict[str, Any]) -> MASTIngestor:
    return MASTIngestor(source_name="mast", output_dir=output_dir, config=config)
