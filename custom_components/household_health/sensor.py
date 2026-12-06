"""Canonical per-member health sensors."""

from __future__ import annotations

import math
from datetime import datetime, timedelta
from typing import Any

from homeassistant.components.sensor import SensorEntity
from homeassistant.const import STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import Event, EventStateChangedData, HomeAssistant, State, callback
from homeassistant.helpers.device_registry import DeviceEntryType, DeviceInfo
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
from homeassistant.helpers.event import (
    async_track_state_change_event,
    async_track_time_change,
    async_track_time_interval,
)
from homeassistant.util import dt as dt_util

from . import HouseholdHealthConfigEntry
from .const import CONF_EXCLUDED, DOMAIN, STALE_CHECK_MINUTES
from .freshness import reported_live
from .metrics import METRICS, Kind, Metric
from .resolver import Candidate


async def async_setup_entry(
    hass: HomeAssistant,
    entry: HouseholdHealthConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Create a canonical sensor for every resolved, non-excluded metric."""
    excluded = set(entry.options.get(CONF_EXCLUDED, []))
    sources = entry.runtime_data
    device = DeviceInfo(
        identifiers={(DOMAIN, entry.entry_id)},
        manufacturer="Household Health",
        entry_type=DeviceEntryType.SERVICE,
    )
    async_add_entities(
        HealthMetricSensor(entry.entry_id, device, metric, sources[metric.key])
        for metric in METRICS
        if metric.key in sources and metric.key not in excluded
    )


def _sleep_stages(attrs: dict[str, Any]) -> list[dict[str, str]] | None:
    """Turn the Android app's parallel stage lists into [{stage, start, end}]."""
    types = attrs.get("stageTypes")
    starts = attrs.get("stageStartTimes")
    ends = attrs.get("stageEndTimes")
    if not (isinstance(types, list) and isinstance(starts, list) and isinstance(ends, list)):
        return None
    # Uneven lists: pair what we can. strict=None/omitted are equivalent.
    rows = zip(types, starts, ends, strict=False)  # pragma: no mutate
    return [{"stage": t, "start": s, "end": e} for t, s, e in rows]


def _measured_at(hass: HomeAssistant, state: State) -> datetime | None:
    """When the reading was taken, not when the phone last re-sent it.

    Health Connect sensors carry the record time in a "date" attribute; the
    Companion app re-reports the newest record on every update, so an old
    reading can look fresh by last_reported alone. Capped at the report time
    so a phone with a wrong clock can't win with a future date.

    Without a date (Wear OS sensors) the report time is all there is, unless
    the state was restored at startup: then the reading's age is unknown (None).
    """
    raw = state.attributes.get("date")
    measured = dt_util.parse_datetime(raw) if isinstance(raw, str) else None
    if measured is not None:
        return min(dt_util.as_utc(measured), state.last_reported)
    return state.last_reported if reported_live(hass, state) else None


def _recency(hass: HomeAssistant, state: State) -> float:
    """Sort key: newer readings first; unknown age sorts below everything."""
    measured = _measured_at(hass, state)
    return measured.timestamp() if measured else -math.inf


def _timing(hass: HomeAssistant, metric: Metric, state: State, now: datetime) -> dict[str, Any]:
    """When the source reported and measured, and whether that is too long ago."""
    measured = _measured_at(hass, state)
    return {
        "source_updated": state.last_reported.isoformat(),
        "measured_at": measured.isoformat() if measured else None,
        "stale": measured is None or now - measured > timedelta(hours=metric.stale_hours),
    }


class HealthMetricSensor(SensorEntity):
    """One canonical metric for one household member, fed by a source sensor."""

    _attr_has_entity_name = True
    _attr_should_poll = False

    def __init__(
        self,
        entry_id: str,
        device: DeviceInfo,
        metric: Metric,
        candidates: tuple[Candidate, ...],
    ) -> None:
        self.metric = metric
        self.candidates = candidates
        self._attr_unique_id = f"{entry_id}_{metric.key}"
        self._attr_device_info = device
        self._attr_name = metric.name
        # Exposed in the frontend's entity registry, even while unavailable:
        # the Lovelace cards find each member's sensors by it.
        self._attr_translation_key = metric.key
        self._attr_icon = metric.icon
        self._attr_device_class = metric.device_class
        self._attr_state_class = metric.state_class
        self._attr_native_unit_of_measurement = metric.unit
        self._attr_suggested_display_precision = metric.precision

    async def async_added_to_hass(self) -> None:
        """Follow the source sensor, re-check at midnight and periodically."""
        self.async_on_remove(
            async_track_state_change_event(
                self.hass, [c.entity_id for c in self.candidates], self._on_source
            )
        )
        # Mutating these fields only adds extra (harmless) recomputes or shifts
        # the tick by a second; the midnight test pins the behaviour.
        midnight = async_track_time_change(  # pragma: no mutate
            self.hass,
            self._on_tick,
            hour=0,
            minute=0,
            second=1,  # pragma: no mutate
        )
        self.async_on_remove(midnight)
        self.async_on_remove(
            async_track_time_interval(
                self.hass, self._on_tick, timedelta(minutes=STALE_CHECK_MINUTES)
            )
        )
        self._recompute()

    @callback
    def _on_source(self, _event: Event[EventStateChangedData]) -> None:
        self._recompute()
        self.async_write_ha_state()

    @callback
    def _on_tick(self, _now: datetime) -> None:
        self._recompute()
        self.async_write_ha_state()

    def _parse(self, candidate: Candidate, state: State | None) -> float | datetime | None:
        if state is None or state.state in (STATE_UNKNOWN, STATE_UNAVAILABLE):
            return None
        if self.metric.kind is Kind.TIMESTAMP:
            return dt_util.parse_datetime(state.state)
        try:
            return float(state.state) * candidate.source.scale
        except ValueError:
            return None

    def _pick(self) -> tuple[Candidate, State, float | datetime] | None:
        """Choose the source to report.

        Daily totals and timestamps: first usable source in priority order
        (Health Connect merges phone + watch; switching sources mid-day could
        make a total_increasing value drop, which statistics treat as a reset).
        Measurements: the most recently *measured* usable source.
        """
        usable = []
        for candidate in self.candidates:
            state = self.hass.states.get(candidate.entity_id)
            value = self._parse(candidate, state)
            if value is not None and state is not None:
                usable.append((candidate, state, value))
        if not usable:
            return None
        if self.metric.kind is Kind.MEASUREMENT:
            # max() keeps the first of equals, so ties go to priority order.
            return max(usable, key=lambda u: _recency(self.hass, u[1]))
        return usable[0]

    @callback
    def _recompute(self) -> None:
        metric = self.metric
        picked = self._pick()
        if picked is None:
            self._attr_available = False
            self._attr_native_value = None
            self._attr_extra_state_attributes = {
                "sources": [c.entity_id for c in self.candidates],
            }
            return
        candidate, state, value = picked

        now = dt_util.now()
        # Daily totals: a phone that hasn't synced since midnight still shows
        # yesterday's total. Report 0 until it syncs.
        if metric.kind is Kind.DAILY and state.last_reported < dt_util.start_of_local_day(now):
            value = 0.0

        attrs: dict[str, Any] = {
            "source_entity": candidate.entity_id,
            "source_platform": str(candidate.source.platform),
            **_timing(self.hass, metric, state, now),
        }
        if len(self.candidates) > 1:
            attrs["sources"] = [c.entity_id for c in self.candidates]
        if metric.note:
            attrs["note"] = metric.note
        if metric.key == "sleep_duration" and (stages := _sleep_stages(dict(state.attributes))):
            attrs["stages"] = stages

        self._attr_extra_state_attributes = attrs
        self._attr_available = True
        self._attr_native_value = value
