"""Resolver tests."""

from __future__ import annotations

from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er

from custom_components.household_health.metrics import Platform
from custom_components.household_health.resolver import resolve_sources

from .conftest import Phone


def _entities(found, key: str) -> list[str]:
    return [c.entity_id for c in found[key]]


async def test_resolves_real_s25_sensor_set(hass: HomeAssistant, phone: Phone) -> None:
    found = resolve_sources(hass, [phone.device_id])
    assert _entities(found, "steps") == [phone.entity("daily_steps")]
    assert _entities(found, "heart_rate") == [phone.entity("heart_rate")]
    assert _entities(found, "resting_heart_rate") == [phone.entity("resting_heart_rate")]
    assert _entities(found, "sleep_deep") == [phone.entity("deep_sleep_duration")]
    assert _entities(found, "sleep_duration") == [phone.entity("sleep_duration")]
    assert _entities(found, "floors") == [phone.entity("daily_floors")]
    # Only the "last sample" active calories sensor exists on this app version;
    # it must not be mistaken for the daily total.
    assert "active_energy" not in found
    assert len(found) == 31


async def test_watch_alone(hass: HomeAssistant, watch: Phone) -> None:
    found = resolve_sources(hass, [watch.device_id])
    assert set(found) == {"steps", "distance", "floors", "heart_rate"}
    assert found["heart_rate"][0].source.platform is Platform.WEAR_OS
    # Watch distance is meters like the phone's.
    assert found["distance"][0].source.scale == 0.001


async def test_phone_and_watch_priority(hass: HomeAssistant, phone: Phone, watch: Phone) -> None:
    # Health Connect first regardless of device order.
    for order in ([phone.device_id, watch.device_id], [watch.device_id, phone.device_id]):
        found = resolve_sources(hass, order)
        assert _entities(found, "steps") == [
            phone.entity("daily_steps"),
            watch.entity("daily_steps"),
        ]
        # Exact id match: phone "health_connect_heart_rate" and watch
        # "heart_rate" are distinct; resting HR doesn't leak in.
        assert _entities(found, "heart_rate") == [
            phone.entity("heart_rate"),
            watch.entity("heart_rate"),
        ]
        assert len(found) == 31


async def test_renamed_entity_still_resolves(hass: HomeAssistant, phone: Phone) -> None:
    er.async_get(hass).async_update_entity(
        phone.entity("daily_steps"), new_entity_id="sensor.my_steps"
    )
    assert _entities(resolve_sources(hass, [phone.device_id]), "steps") == ["sensor.my_steps"]


async def test_disabled_entity_skipped(hass: HomeAssistant, phone: Phone) -> None:
    er.async_get(hass).async_update_entity(
        phone.entity("weight"), disabled_by=er.RegistryEntryDisabler.USER
    )
    assert "weight" not in resolve_sources(hass, [phone.device_id])


async def test_ignores_non_sensor_and_foreign_ids(hass: HomeAssistant) -> None:
    from .conftest import WEBHOOK_ID, add_phone

    phone = add_phone(hass, sensors={})
    mobile_entry = hass.config_entries.async_entries("mobile_app")[0]
    reg = er.async_get(hass)
    # Registered before the real sensor: must be skipped, not end the scan.
    reg.async_get_or_create(
        "binary_sensor",
        "mobile_app",
        f"{WEBHOOK_ID}_health_connect_weight",
        device_id=phone.device_id,
        config_entry=mobile_entry,
    )
    # unique_id with another phone's webhook prefix (same length as ours).
    reg.async_get_or_create(
        "sensor",
        "mobile_app",
        f"{'e' * 32}_health_connect_heart_rate",
        device_id=phone.device_id,
        config_entry=mobile_entry,
    )
    reg.async_get_or_create(
        "sensor",
        "mobile_app",
        f"{WEBHOOK_ID}_health_connect_steps",
        device_id=phone.device_id,
        config_entry=mobile_entry,
        suggested_object_id="sm_s931w_daily_steps",
    )
    assert set(resolve_sources(hass, [phone.device_id])) == {"steps"}


async def test_entity_without_config_entry_ignored(hass: HomeAssistant) -> None:
    from .conftest import WEBHOOK_ID, add_phone

    phone = add_phone(hass, sensors={})
    er.async_get(hass).async_get_or_create(
        "sensor",
        "mobile_app",
        f"{WEBHOOK_ID}_health_connect_steps",
        device_id=phone.device_id,
    )
    assert resolve_sources(hass, [phone.device_id]) == {}
