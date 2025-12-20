"""ZTF ingestion connector scaffolding."""

from __future__ import annotations

import logging
from pathlib import Path
from typing import Any, Iterable

from alerce.core import Alerce

from .base import BaseIngestor
from .schemas import ZTFRecord

logger = logging.getLogger(__name__)


class ZTFIngestor(BaseIngestor):
    """Ingests alert packets and imagery metadata from ZTF via ALeRCE."""

    record_model = ZTFRecord

    def __init__(self, source_name: str, output_dir: Path, config: dict[str, Any]) -> None:
        super().__init__(source_name, output_dir, config)
        self.client = Alerce()

    def fetch(
        self,
        limit: int = 10,
        filters: list[str] | None = None,
        **_: Any,
    ) -> Iterable[dict[str, Any]]:
        logger.debug("Fetching ZTF records via ALeRCE client")
        
        # ALeRCE allows querying by classifier, probability, etc.
        # For general stream ingestion, we can just query latest objects
        # or a specific class like 'Periodic-Other' or 'Variable'. 
        # Limits apply to objects, not rows.
        
        try:
            # Step 1: Query Objects
            objects = self.client.query_objects(
                classifier="lc_classifier", 
                class_name="Periodic-Other", 
                limit=limit
            )
            
            records = []
            if objects is not None and not objects.empty:
                logger.info("Found %d objects via ALeRCE", len(objects))
                
                # Step 2: For each object, get lightcurve
                for _, obj_row in objects.iterrows():
                    oid = obj_row["oid"]
                    try:
                        lc = self.client.query_lightcurve(oid)
                        # lc is a dict with keys 'detections' (list) and 'non_detections' (list)
                        detections = lc.get("detections", [])
                        
                        if detections:
                            # Flatten detections into records
                            # detections is a list of dicts
                            for det in detections:
                                record = self._parse_alerce_detection(obj_row, det)
                                if record:
                                    records.append(record)
                    except Exception as e:
                        logger.warning("Failed to fetch lightcurve for %s: %s", oid, e)
                        continue # Skip bad objects
            
            logger.info("Fetched %d ZTF detection records via ALeRCE", len(records))
            return records

        except Exception as e:
            logger.error("ALeRCE API failed: %s", e)
            return []

    def _parse_alerce_detection(self, obj_row: Any, det: Any) -> dict[str, Any] | None:
        try:
            # Mapping ALeRCE columns to ZTFRecord schema
            # obj_row: oid, meanra, meandec
            # det: mjd, magpsf, fid (1=g, 2=r)
            
            # The detection dict might not have 'oid', use the parent object's oid
            object_id = str(obj_row["oid"])
            
            # Prefer detection coordinates, fallback to mean coordinates
            ra = float(det.get("ra", obj_row["meanra"]))
            dec = float(det.get("dec", obj_row["meandec"]))
            
            mjd = float(det["mjd"])
            mag = float(det["magpsf"])
            
            fid = det["fid"]
            filter_code = "g" if fid == 1 else "r" if fid == 2 else "i" if fid == 3 else "unknown"

            return {
                "object_id": object_id,
                "ra": ra,
                "dec": dec,
                "mjd": mjd,
                "mag_psf": mag,
                "filter": filter_code,
                "irsa_payload": {} # No raw payload
            }
        except Exception as e:
            logger.warning("Failed to parse row for object %s: %s", obj_row.get("oid", "unknown"), e)
            return None


def create_ztf_ingestor(output_dir: Path, config: dict[str, Any]) -> ZTFIngestor:
    return ZTFIngestor(source_name="ztf", output_dir=output_dir, config=config)
