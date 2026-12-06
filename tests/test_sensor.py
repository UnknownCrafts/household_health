"""Canonical sensor tests."""

from __future__ import annotations

from datetime import timedelta

from freezegun.api import FrozenDateTimeFactory
from homeassistant.const import EVENT_HOMEASSISTANT_STARTED
from homeassistant.core import CoreState, HomeAssistant
from homeassistant.helpers import entity_registry as er
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import MockConfigEntry, async_fire_time_changed

from custom_components.household_health.const import (
    CONF_DEVICES,
    CONF_EXCLUDED,
    CONF_MEMBER_NAME,
    DOMAIN,
)

from .conftest import Phone, add_phone


async def _setup(
    hass: HomeAssistant, phone: Phone, excluded: list[str] | None = None
) -> MockConfigEntry:
    entry = MockConfigEntry(
        domain=DOMAIN,
        title="Sam",
        unique_id="sam",
        data={CONF_MEMBER_NAME: "Sam", CONF_DEVICES: [phone.device_id]},
        options={CONF_EXCLUDED: excluded or []},
    )
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    return entry


async def test_units_converted(hass: HomeAssistant, phone: Phone) -> None:
    hass.states.async_set(phone.entity("weight"), "72500", {"unit_of_measurement": "g"})
    hass.states.async_set(phone.entity("daily_distance"), "4321", {"unit_of_measurement": "m"})
    hass.states.async_set(phone.entity("height"), "1.8", {"unit_of_measurement": "m"})
    hass.states.async_set(phone.entity("daily_steps"), "8000")
    await _setup(hass, phone)

    weight = hass.states.get("sensor.sam_weight")
    assert float(weight.state) == 72.5
    assert weight.attributes["unit_of_measurement"] == "kg"
    assert weight.attributes["source_entity"] == phone.entity("weight")
    assert float(hass.states.get("sensor.sam_distance").state) == 4.321
    assert float(hass.states.get("sensor.sam_height").state) == 180
    steps = hass.states.get("sensor.sam_steps")
    assert steps.state == "8000.0"
    assert steps.attributes["state_class"] == "total_increasing"


async def test_follows_source_and_unavailable(hass: HomeAssistant, phone: Phone) -> None:
    hass.states.async_set(phone.entity("heart_rate"), "60")
    await _setup(hass, phone)
    hass.states.async_set(phone.entity("heart_rate"), "75")
    await hass.async_block_till_done()
    assert hass.states.get("sensor.sam_heart_rate").state == "75.0"

    hass.states.async_set(phone.entity("heart_rate"), "unavailable")
    await hass.async_block_till_done()
    assert hass.states.get("sensor.sam_heart_rate").state == "unavailable"

    # No source state at all -> unavailable, never 0
    assert hass.states.get("sensor.sam_resting_heart_rate").state == "unavailable"


async def test_daily_total_resets_at_midnight(
    hass: HomeAssistant, phone: Phone, freezer: FrozenDateTimeFactory
) -> None:
    freezer.move_to(dt_util.start_of_local_day() + timedelta(hours=22))
    hass.states.async_set(phone.entity("daily_steps"), "12000")
    hass.states.async_set(phone.entity("weight"), "70000")
    await _setup(hass, phone)
    assert hass.states.get("sensor.sam_steps").state == "12000.0"

    # Phone doesn't sync after midnight: steps go to 0, weight is kept.
    freezer.tick(timedelta(hours=2, minutes=1))
    async_fire_time_changed(hass)
    await hass.async_block_till_done()
    assert hass.states.get("sensor.sam_steps").state == "0.0"
    assert float(hass.states.get("sensor.sam_weight").state) == 70.0

    # Phone syncs the new day's total.
    hass.states.async_set(phone.entity("daily_steps"), "150")
    await hass.async_block_till_done()
    assert hass.states.get("sensor.sam_steps").state == "150.0"


async def test_stale_flag(
    hass: HomeAssistant, phone: Phone, freezer: FrozenDateTimeFactory
) -> None:
    freezer.move_to(dt_util.start_of_local_day() + timedelta(hours=1))
    hass.states.async_set(phone.entity("heart_rate"), "60")
    await _setup(hass, phone)
    assert hass.states.get("sensor.sam_heart_rate").attributes["stale"] is False

    freezer.tick(timedelta(hours=6))  # exactly the limit: still fresh
    async_fire_time_changed(hass)
    await hass.async_block_till_done()
    assert hass.states.get("sensor.sam_heart_rate").attributes["stale"] is False

    freezer.tick(timedelta(hours=1))
    async_fire_time_changed(hass)
    await hass.async_block_till_done()
    assert hass.states.get("sensor.sam_heart_rate").attributes["stale"] is True


async def test_sleep_stages_and_timestamps(hass: HomeAssistant, phone: Phone) -> None:
    hass.states.async_set(
        phone.entity("sleep_duration"),
        "420",
        {
            "stageTypes": ["light", "deep"],
            "stageStartTimes": ["2026-12-05T23:00:00Z", "2026-12-06T01:00:00Z"],
            "stageEndTimes": ["2026-12-06T01:00:00Z", "2026-12-06T02:00:00Z"],
        },
    )
    hass.states.async_set(phone.entity("sleep_start"), "2026-12-05T23:00:00+00:00")
    await _setup(hass, phone)
    sleep = hass.states.get("sensor.sam_sleep")
    assert sleep.state == "420.0"
    assert sleep.attributes["stages"][1] == {
        "stage": "deep",
        "start": "2026-12-06T01:00:00Z",
        "end": "2026-12-06T02:00:00Z",
    }
    assert hass.states.get("sensor.sam_sleep_start").state == "2026-12-05T23:00:00+00:00"


async def test_excluded_metric_not_created(hass: HomeAssistant, phone: Phone) -> None:
    await _setup(hass, phone, excluded=["weight"])
    assert hass.states.get("sensor.sam_weight") is None
    assert hass.states.get("sensor.sam_steps") is not None


async def test_newly_enabled_phone_sensor_appears(hass: HomeAssistant) -> None:
    phone = add_phone(hass, sensors={"daily_steps": "health_connect_steps"})
    await _setup(hass, phone)
    assert hass.states.get("sensor.sam_weight") is None

    # User turns on the weight sensor in the Companion app.
    mobile_entry = hass.config_entries.async_entries("mobile_app")[0]
    er.async_get(hass).async_get_or_create(
        "sensor",
        "mobile_app",
        f"{mobile_entry.data['webhook_id']}_health_connect_weight",
        device_id=phone.device_id,
        config_entry=mobile_entry,
        suggested_object_id="sm_s931w_weight",
    )
    hass.states.async_set(phone.entity("weight"), "70000")
    await hass.async_block_till_done()
    assert float(hass.states.get("sensor.sam_weight").state) == 70.0


async def _setup_devices(hass: HomeAssistant, *devices: Phone) -> None:
    entry = MockConfigEntry(
        domain=DOMAIN,
        title="Sam",
        unique_id="sam",
        data={CONF_MEMBER_NAME: "Sam", CONF_DEVICES: [d.device_id for d in devices]},
        options={CONF_EXCLUDED: []},
    )
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()


async def test_heart_rate_freshest_source_wins(
    hass: HomeAssistant, phone: Phone, watch: Phone, freezer: FrozenDateTimeFactory
) -> None:
    hass.states.async_set(phone.entity("heart_rate"), "70")
    freezer.tick(timedelta(minutes=5))
    hass.states.async_set(watch.entity("heart_rate"), "64")
    await _setup_devices(hass, phone, watch)
    hr = hass.states.get("sensor.sam_heart_rate")
    assert hr.state == "64.0"
    assert hr.attributes["source_platform"] == "wear_os"

    freezer.tick(timedelta(minutes=5))
    hass.states.async_set(phone.entity("heart_rate"), "72")
    await hass.async_block_till_done()
    hr = hass.states.get("sensor.sam_heart_rate")
    assert hr.state == "72.0"
    assert hr.attributes["source_platform"] == "health_connect"


async def test_steps_prefer_health_connect_watch_fallback(
    hass: HomeAssistant, phone: Phone, watch: Phone, freezer: FrozenDateTimeFactory
) -> None:
    freezer.move_to(dt_util.start_of_local_day() + timedelta(hours=10))
    hass.states.async_set(phone.entity("daily_steps"), "6000")
    freezer.tick(timedelta(minutes=5))
    # Watch is fresher but counts wrist steps only: must not win.
    hass.states.async_set(watch.entity("daily_steps"), "6500")
    await _setup_devices(hass, phone, watch)
    assert hass.states.get("sensor.sam_steps").state == "6000.0"

    # Phone sensor goes unavailable -> fall back to the watch.
    hass.states.async_set(phone.entity("daily_steps"), "unavailable")
    await hass.async_block_till_done()
    steps = hass.states.get("sensor.sam_steps")
    assert steps.state == "6500.0"
    assert steps.attributes["source_entity"] == watch.entity("daily_steps")


async def test_midnight_timer_resets_before_periodic_check(
    hass: HomeAssistant, phone: Phone, freezer: FrozenDateTimeFactory
) -> None:
    # Set up at 23:50 so the 15-minute recheck next fires at 00:05; only the
    # midnight timer can zero the total at 00:00:02.
    freezer.move_to(dt_util.start_of_local_day() + timedelta(hours=23, minutes=50))
    hass.states.async_set(phone.entity("daily_steps"), "9000")
    await _setup(hass, phone)
    freezer.tick(timedelta(minutes=10, seconds=2))
    async_fire_time_changed(hass)
    await hass.async_block_till_done()
    assert hass.states.get("sensor.sam_steps").state == "0.0"


async def test_malformed_sleep_stages(hass: HomeAssistant, phone: Phone) -> None:
    hass.states.async_set(
        phone.entity("sleep_duration"),
        "400",
        {"stageTypes": ["light", "deep"], "stageStartTimes": ["a", "b"], "stageEndTimes": ["x"]},
    )
    await _setup(hass, phone)
    # Uneven lists: pair what we can rather than failing.
    assert hass.states.get("sensor.sam_sleep").attributes["stages"] == [
        {"stage": "light", "start": "a", "end": "x"}
    ]
    for bad in (
        {"stageTypes": "light", "stageStartTimes": [], "stageEndTimes": []},
        {"stageTypes": [], "stageStartTimes": "a", "stageEndTimes": []},
        {"stageTypes": ["light"], "stageStartTimes": ["a"], "stageEndTimes": "x"},
    ):
        hass.states.async_set(phone.entity("sleep_duration"), "400", bad)
        await hass.async_block_till_done()
        assert "stages" not in hass.states.get("sensor.sam_sleep").attributes


async def test_member_device_and_entity_details(hass: HomeAssistant, phone: Phone) -> None:
    from homeassistant.helpers import device_registry as dr

    hass.states.async_set(phone.entity("daily_steps"), "10")
    entry = await _setup(hass, phone)
    ent = er.async_get(hass).async_get("sensor.sam_steps")
    assert ent.unique_id == f"{entry.entry_id}_steps"
    device = dr.async_get(hass).async_get(ent.device_id)
    assert (DOMAIN, entry.entry_id) in device.identifiers
    assert device.name == "Sam"
    assert device.manufacturer == "Household Health"
    assert device.entry_type is dr.DeviceEntryType.SERVICE
    assert ent.options["sensor"]["suggested_display_precision"] == 0
    assert hass.states.get("sensor.sam_steps").attributes["icon"] == "mdi:shoe-print"


async def test_entry_without_exclusions_option(hass: HomeAssistant, phone: Phone) -> None:
    # Entries created before exclusions existed have no options at all.
    entry = MockConfigEntry(
        domain=DOMAIN,
        title="Sam",
        unique_id="sam",
        data={CONF_MEMBER_NAME: "Sam", CONF_DEVICES: [phone.device_id]},
    )
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    assert hass.states.get("sensor.sam_weight") is not None


async def test_empty_source_value_is_unavailable(hass: HomeAssistant, phone: Phone) -> None:
    hass.states.async_set(phone.entity("heart_rate"), "")
    hass.states.async_set(phone.entity("sleep_start"), "")
    await _setup(hass, phone)
    assert hass.states.get("sensor.sam_heart_rate").state == "unavailable"
    assert hass.states.get("sensor.sam_sleep_start").state == "unavailable"


async def test_old_reading_resent_by_phone_loses_to_live_watch(
    hass: HomeAssistant, phone: Phone, watch: Phone, freezer: FrozenDateTimeFactory
) -> None:
    now = dt_util.utcnow()
    hass.states.async_set(watch.entity("heart_rate"), "72")
    freezer.tick(timedelta(minutes=5))
    # Phone re-sends a reading taken 3 hours ago; it reports later than the
    # watch but its measurement is older.
    old = (now - timedelta(hours=3)).isoformat()
    hass.states.async_set(phone.entity("heart_rate"), "55", {"date": old})
    await _setup_devices(hass, phone, watch)
    hr = hass.states.get("sensor.sam_heart_rate")
    assert hr.state == "72.0"
    assert hr.attributes["source_platform"] == "wear_os"


async def test_stale_and_measured_at_use_reading_time(
    hass: HomeAssistant, phone: Phone, freezer: FrozenDateTimeFactory
) -> None:
    now = dt_util.utcnow()
    old = now - timedelta(hours=7)
    hass.states.async_set(phone.entity("heart_rate"), "55", {"date": old.isoformat()})
    await _setup(hass, phone)
    hr = hass.states.get("sensor.sam_heart_rate")
    assert hr.attributes["measured_at"] == old.isoformat()
    assert hr.attributes["stale"] is True  # reported just now, measured 7 h ago


async def test_future_or_bad_dates_fall_back_to_report_time(
    hass: HomeAssistant, phone: Phone, freezer: FrozenDateTimeFactory
) -> None:
    now = dt_util.utcnow()
    future = (now + timedelta(days=1)).isoformat()
    hass.states.async_set(phone.entity("heart_rate"), "60", {"date": future})
    hass.states.async_set(phone.entity("resting_heart_rate"), "50", {"date": "not a date"})
    hass.states.async_set(phone.entity("weight"), "70000", {"date": 12345})
    await _setup(hass, phone)
    for name in ("heart_rate", "resting_heart_rate", "weight"):
        attrs = hass.states.get(f"sensor.sam_{name}").attributes
        assert attrs["measured_at"] == attrs["source_updated"] == now.isoformat()


async def test_translation_key_and_note(
    hass: HomeAssistant, phone: Phone, entity_registry: er.EntityRegistry
) -> None:
    """The Lovelace cards find sensors by translation key, even when unavailable."""
    hass.states.async_set(phone.entity("heart_rate_variability"), "41")
    await _setup(hass, phone)

    hrv = hass.states.get("sensor.sam_heart_rate_variability")
    assert entity_registry.async_get(hrv.entity_id).translation_key == "hrv"
    assert hrv.attributes["note"] == "RMSSD (Health Connect); not comparable with Apple's SDNN"
    assert hass.states.get("sensor.sam_weight").state == "unavailable"
    assert entity_registry.async_get("sensor.sam_weight").translation_key == "weight"
    assert "note" not in hass.states.get("sensor.sam_steps").attributes


async def test_watch_value_restored_at_startup_has_unknown_age(
    hass: HomeAssistant, phone: Phone, watch: Phone, freezer: FrozenDateTimeFactory
) -> None:
    """A restart restores the watch's last value stamped with the restart time.

    It must not beat a real, dated Health Connect reading taken before the restart.
    """
    hass.set_state(CoreState.not_running)
    freezer.move_to("2026-12-06T18:22:00Z")
    hass.states.async_set(watch.entity("heart_rate"), "55")  # restored, hours old
    await _setup_devices(hass, phone, watch)
    hr = hass.states.get("sensor.sam_heart_rate")
    assert hr.state == "55.0"  # nothing better yet, but flagged
    assert hr.attributes["measured_at"] is None
    assert hr.attributes["stale"] is True

    hass.set_state(CoreState.running)
    hass.bus.async_fire(EVENT_HOMEASSISTANT_STARTED)
    await hass.async_block_till_done()
    freezer.move_to("2026-12-06T18:36:00Z")
    hass.states.async_set(phone.entity("heart_rate"), "76", {"date": "2026-12-06T17:59:00Z"})
    await hass.async_block_till_done()
    hr = hass.states.get("sensor.sam_heart_rate")
    assert hr.state == "76.0"
    assert hr.attributes["source_platform"] == "health_connect"
    assert hr.attributes["measured_at"] == "2026-12-06T17:59:00+00:00"

    # A live watch report after startup is trusted again.
    freezer.move_to("2026-12-06T18:40:00Z")
    hass.states.async_set(watch.entity("heart_rate"), "61")
    await hass.async_block_till_done()
    hr = hass.states.get("sensor.sam_heart_rate")
    assert hr.state == "61.0"
    assert hr.attributes["source_platform"] == "wear_os"
    assert hr.attributes["stale"] is False


async def test_restored_sources_keep_priority_order(
    hass: HomeAssistant, phone: Phone, watch: Phone
) -> None:
    """Two readings of unknown age: Health Connect (listed first) wins."""
    hass.set_state(CoreState.not_running)
    hass.states.async_set(phone.entity("heart_rate"), "70")
    hass.states.async_set(watch.entity("heart_rate"), "55")
    await _setup_devices(hass, phone, watch)
    assert hass.states.get("sensor.sam_heart_rate").attributes["source_platform"] == (
        "health_connect"
    )
