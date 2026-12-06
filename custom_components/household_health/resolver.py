"""Find the Companion app source entities for a member's devices."""

from __future__ import annotations

from collections.abc import Iterable
from dataclasses import dataclass

from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er

from .metrics import METRICS, Source

MOBILE_APP = "mobile_app"


@dataclass(frozen=True, slots=True)
class Candidate:
    """A source entity that can feed a metric."""

    entity_id: str
    source: Source


def _sensor_id(hass: HomeAssistant, entry: er.RegistryEntry) -> str | None:
    """App sensor id: mobile_app unique_id is "<webhook_id>_<sensor id>"."""
    # Any missing id gives "no entry"; the "" literal itself doesn't matter.
    config_entry = hass.config_entries.async_get_entry(
        entry.config_entry_id or ""  # pragma: no mutate
    )
    webhook_id = getattr(config_entry, "data", {}).get("webhook_id")
    if not webhook_id:
        return None
    prefix = f"{webhook_id}_"
    return entry.unique_id[len(prefix) :] if entry.unique_id.startswith(prefix) else None


def _device_sensors(
    hass: HomeAssistant, registry: er.EntityRegistry, device_id: str
) -> dict[str, str]:
    """{app sensor id: entity_id} for a device's enabled mobile_app sensors."""
    by_sensor: dict[str, str] = {}
    for entry in er.async_entries_for_device(registry, device_id):
        if entry.platform != MOBILE_APP or entry.domain != "sensor":
            continue
        if (sensor_id := _sensor_id(hass, entry)) is not None:
            by_sensor[sensor_id] = entry.entity_id
    return by_sensor


def resolve_sources(
    hass: HomeAssistant, device_ids: Iterable[str]
) -> dict[str, tuple[Candidate, ...]]:
    """Return {metric key: candidates in priority order} for mobile_app devices.

    Matches the exact app sensor id taken from unique_id, never entity_id, so
    renamed entities still resolve and e.g. the watch's "heart_rate" can't be
    confused with the phone's "health_connect_heart_rate". Priority: metric
    source order (Health Connect before Wear OS), then device order. Disabled
    entities are skipped.
    """
    registry = er.async_get(hass)
    per_device = [_device_sensors(hass, registry, device_id) for device_id in device_ids]

    found: dict[str, tuple[Candidate, ...]] = {}
    for metric in METRICS:
        candidates = tuple(
            Candidate(by_sensor[source.sensor_id], source)
            for source in metric.sources
            for by_sensor in per_device
            if source.sensor_id in by_sensor
        )
        if candidates:
            found[metric.key] = candidates
    return found
