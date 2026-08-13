"""Clinical and encounter formatter components for master schema."""

from datetime import datetime
from typing import Any

from library_ai_logging.logging_config import setup_logging

from app.observability import described_component as component

logger = setup_logging()


@component
class EncounterTimestampFormatterNode:
    """Format encounter timestamp and calculate 4 months ago date.

    This component processes the raw timestamp from the database and
    calculates a date 4 months prior for use in clinical data queries.
    """

    @component.output_types(ts_four_months_ago=str, encounter_timestamp=str)
    def run(self, timestamp_data: list[dict]) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(ts_four_months_ago=str, encounter_timestamp=str)
    async def run_async(
        self,
        timestamp_data: list[dict],
    ) -> dict[str, Any]:
        """Format timestamp and calculate 4 months prior date.

        Args:
            timestamp_data: Raw timestamp data from EncounterTimestampRetrieverNode.

        Returns:
            Dictionary with:
                - ts_four_months_ago: Timestamp 4 months prior (for date range queries)
                - encounter_timestamp: Original encounter timestamp

        """
        logger.info("Formatting encounter timestamp")

        if not timestamp_data:
            logger.warning("No timestamp data received")
            return {"ts_four_months_ago": "", "encounter_timestamp": ""}

        timestamp_str = str(timestamp_data[0].get("create_timestamp", "")).strip()

        if not timestamp_str:
            logger.warning("Empty create_timestamp in data")
            return {"ts_four_months_ago": "", "encounter_timestamp": ""}

        dt = self._parse_timestamp(timestamp_str)
        timestamp_str = self._format_timestamp(dt)

        # Subtract 4 months manually
        year = dt.year
        month = dt.month - 4
        day = dt.day

        if month <= 0:
            month += 12
            year -= 1

        # Handle end-of-month overflows (e.g., Sept 31 -> Sept 30)
        while True:
            try:
                dt_four_months_earlier = dt.replace(year=year, month=month, day=day)
                break
            except ValueError:
                day -= 1  # Decrease day until valid date is found

        # Format back with milliseconds (trim microseconds to milliseconds)
        result_str = dt_four_months_earlier.strftime("%Y-%m-%d %H:%M:%S.%f")[:-3]

        logger.info(
            f"Timestamp formatted: encounter={timestamp_str}, "
            f"four_months_ago={result_str}"
        )

        return {
            "ts_four_months_ago": result_str,
            "encounter_timestamp": timestamp_str,
        }

    @staticmethod
    def _parse_timestamp(timestamp_str: str) -> datetime:
        normalized = timestamp_str.replace("T", " ").replace("Z", "")

        formats = (
            "%Y-%m-%d %H:%M:%S.%f",
            "%Y-%m-%d %H:%M:%S",
            "%Y-%m-%d",
            "%m/%d/%Y",
        )
        candidates = [normalized]
        if "/" in normalized and "." in normalized and " " not in normalized:
            candidates.append(normalized.split(".", 1)[0])

        for candidate in candidates:
            for fmt in formats:
                try:
                    return datetime.strptime(candidate, fmt)
                except ValueError:
                    continue

        raise ValueError(
            f"Unsupported encounter timestamp format '{timestamp_str}'. "
            "Expected SQL datetime, ISO datetime, ISO date, or Athena MM/DD/YYYY date."
        )

    @staticmethod
    def _format_timestamp(dt: datetime) -> str:
        return dt.strftime("%Y-%m-%d %H:%M:%S.%f")[:-3]


# ============================================================================
# Stage 6: Parallel Clinical Data Formatters
# ============================================================================


@component
class PhysicalExamFormatterNode:
    """Format physical exam data into structured output.

    Wraps the physical exam records into a physical_exam_history structure
    for inclusion in the master schema.
    """

    @component.output_types(physical_exam_history=dict)
    def run(self, physical_exam_data: list[dict]) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(physical_exam_history=dict)
    async def run_async(
        self,
        physical_exam_data: list[dict],
    ) -> dict[str, Any]:
        """Format physical exam data into structured output.

        Args:
            physical_exam_data: Raw physical exam records from retriever.

        Returns:
            Dictionary with 'physical_exam_history' containing formatted data.

        """
        logger.info("Formatting physical exam data")

        if physical_exam_data:
            pe_history = {"physical_exam_history": physical_exam_data}
            logger.info(f"Formatted {len(physical_exam_data)} physical exam records")
            return {"physical_exam_history": pe_history}
        else:
            logger.info("No physical exam records found")
            return {"physical_exam_history": {"physical_exam_history": []}}


def _normalize_priority(val: Any) -> int | None:
    """Convert priority value to int if possible.

    Accepts numeric, float-like strings, or returns None for empty/invalid.

    Args:
        val: Priority value to normalize.

    Returns:
        Integer priority or None if invalid.

    """
    if val is None:
        return None
    if val == "":
        return None
    try:
        return int(float(val))
    except (ValueError, TypeError):
        return None


@component
class DAPFormatterNode:
    """Format DAP (Diagnosis/Assessment/Plan) data into structured output.

    Groups DAP records by encounter + code + priority, consolidates D/A/P
    entries, and sorts by encounter date and priority.
    """

    @component.output_types(dap_data=dict)
    def run(self, dap_data: list[dict]) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(dap_data=dict)
    async def run_async(
        self,
        dap_data: list[dict],
    ) -> dict[str, Any]:
        """Format DAP data into structured output.

        Args:
            dap_data: Raw DAP records from retriever.

        Returns:
            Dictionary with 'dap_data' containing formatted and sorted DAP data.

        """
        logger.info("Formatting DAP data")

        if not dap_data:
            logger.info("No DAP records found")
            return {"dap_data": {"dap": []}}

        grouped: dict[tuple, dict] = {}

        for r in dap_data:
            # Normalize timestamp into YYYY-MM-DD
            ts = r.get("create_timestamp")
            if ts:
                if isinstance(ts, (int, float)):  # epoch ms
                    dt = datetime.fromtimestamp(ts / 1000.0)
                else:  # ISO string
                    dt = datetime.fromisoformat(str(ts).split(".")[0])
                date_key = dt.strftime("%Y-%m-%d")
            else:
                date_key = "unknown"

            # Encounter ID (preferred grouping key)
            enc_id = r.get("enc_id")
            enc_key = enc_id or date_key

            # Priority
            priority = _normalize_priority(r.get("PriorityDisplay"))
            if priority is None:
                priority = _normalize_priority(r.get("DiagnosisPriority"))
            if priority is None:
                priority = 999  # fallback default

            # Diagnosis code (cleaned)
            code = (r.get("diagnosis_code_id") or "").strip()

            # Use encounter + code + priority for uniqueness
            key = (enc_key, code, priority)

            # Initialize entry
            if key not in grouped:
                grouped[key] = {
                    "EncounterDate": date_key,
                    "DiagnosisPriority": priority,
                    "enc_id": enc_id,
                    "Diagnosis": {},
                    "Assessment": "",
                    "Plan": "",
                }

            # Consolidate D/A/P
            dap = r.get("DAP")
            desc = r.get("Description") or ""

            if dap == "D":
                grouped[key]["Diagnosis"] = {
                    "Code": code,
                    "Description": desc,
                }
            elif dap == "A":
                if desc.strip():
                    grouped[key]["Assessment"] = desc
            elif dap == "P" and desc.strip():
                grouped[key]["Plan"] = desc

        # Sort output by EncounterDate, then priority
        dap_sorted = sorted(
            grouped.values(),
            key=lambda x: (x["EncounterDate"], x["DiagnosisPriority"]),
        )

        logger.info(f"Formatted {len(dap_sorted)} DAP entries")
        return {"dap_data": {"dap": dap_sorted}}


@component
class OrdersFormatterNode:
    """Format orders data into structured output.

    Wraps the order records into an orders structure
    for inclusion in the master schema.
    """

    @component.output_types(orders_history=dict)
    def run(self, orders_data: list[dict]) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(orders_history=dict)
    async def run_async(
        self,
        orders_data: list[dict],
    ) -> dict[str, Any]:
        """Format orders data into structured output.

        Args:
            orders_data: Raw order records from retriever.

        Returns:
            Dictionary with 'orders_history' containing formatted data.

        """
        logger.info("Formatting orders data")

        if orders_data:
            orders_history = {"orders": orders_data}
            logger.info(f"Formatted {len(orders_data)} order records")
            return {"orders_history": orders_history}
        else:
            logger.info("No order records found")
            return {"orders_history": {"orders": []}}


@component
class HOPIFormatterNode:
    """Format HOPI (History of Present Illness) data into structured output.

    Wraps the HOPI records into a hopi structure
    for inclusion in the master schema.
    """

    @component.output_types(hopi_history=dict)
    def run(self, hopi_data: list[dict]) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(hopi_history=dict)
    async def run_async(
        self,
        hopi_data: list[dict],
    ) -> dict[str, Any]:
        """Format HOPI data into structured output.

        Args:
            hopi_data: Raw HOPI records from retriever.

        Returns:
            Dictionary with 'hopi_history' containing formatted data.

        """
        logger.info("Formatting HOPI data")

        if hopi_data:
            hopi_history = {"hopi": hopi_data}
            logger.info(f"Formatted {len(hopi_data)} HOPI records")
            return {"hopi_history": hopi_history}
        else:
            logger.info("No HOPI records found")
            return {"hopi_history": {"hopi": []}}


@component
class FrontendEncounterFormatterNode:
    """Format patient encounter data for frontend display.

    Wraps the patient encounter records into a patient_encounter structure
    for inclusion in the master schema.
    """

    @component.output_types(patient_encounter=dict)
    def run(self, frontend_encounter_data: list[dict]) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(patient_encounter=dict)
    async def run_async(
        self,
        frontend_encounter_data: list[dict],
    ) -> dict[str, Any]:
        """Format patient encounter data into structured output.

        Args:
            frontend_encounter_data: Raw encounter records from retriever.

        Returns:
            Dictionary with 'patient_encounter' containing formatted data.

        """
        logger.info("Formatting frontend encounter data")

        if frontend_encounter_data:
            patient_encounter = {"patient_encounter": frontend_encounter_data}
            logger.info(
                f"Formatted {len(frontend_encounter_data)} patient encounter records"
            )
            return {"patient_encounter": patient_encounter}
        else:
            logger.info("No patient encounter records found")
            return {"patient_encounter": {"patient_encounter": []}}
