"""Config and options flow tests."""

from __future__ import annotations

from typing import Any

from homeassistant.config_entries import SOURCE_USER
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.household_health.const import (
    CONF_DEVICES,
    CONF_EXCLUDED,
    CONF_MEMBER_NAME,
    DOMAIN,
)

from .conftest import Phone, add_phone


async def _submit_member(
    hass: HomeAssistant, device_id: str, name: str = "Sam", **extra: Any
) -> dict[str, Any]:
    """Start the flow and submit the first (member) step."""
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    return await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_MEMBER_NAME: name, CONF_DEVICES: [device_id], **extra}
    )


async def _add_member(hass: HomeAssistant, device_id: str, shared: list[str]) -> MockConfigEntry:
    """Run the whole flow and return the created entry."""
    result = await _submit_member(hass, device_id)
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {"shared_metrics": shared}
    )
    await hass.async_block_till_done()
    return result["result"]


def _field(result: dict[str, Any], name: str) -> tuple[Any, Any]:
    """(schema key, selector) for a form field."""
    for key, selector in result["data_schema"].schema.items():
        if key == name:
            return key, selector
    raise AssertionError(f"{name} not in form")


async def test_happy_path(hass: HomeAssistant, phone: Phone) -> None:
    result = await _submit_member(hass, phone.device_id)
    assert result["step_id"] == "metrics"
    assert result["description_placeholders"] == {"count": "31"}

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {"shared_metrics": ["steps", "heart_rate"]}
    )
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert result["title"] == "Sam"
    excluded = result["options"][CONF_EXCLUDED]
    assert "weight" in excluded
    assert "steps" not in excluded
    await hass.async_block_till_done()
    assert hass.states.get("sensor.sam_steps") is not None
    assert hass.states.get("sensor.sam_weight") is None


async def test_no_health_sensors_keeps_input(hass: HomeAssistant) -> None:
    bare = add_phone(hass, sensors={})
    result = await _submit_member(hass, bare.device_id)
    assert result["type"] is FlowResultType.FORM
    assert result["errors"] == {"base": "no_health_sensors"}
    key, _ = _field(result, CONF_MEMBER_NAME)
    assert key.description == {"suggested_value": "Sam"}


async def test_duplicate_name_aborts(hass: HomeAssistant, phone: Phone) -> None:
    await _add_member(hass, phone.device_id, ["steps"])
    result = await _submit_member(hass, phone.device_id)
    assert result["type"] is FlowResultType.ABORT
    assert result["reason"] == "already_configured"


async def test_user_form_fields(hass: HomeAssistant, phone: Phone) -> None:
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    assert result["step_id"] == "user"
    _, devices = _field(result, CONF_DEVICES)
    assert devices.config["integration"] == "mobile_app"
    assert devices.config["multiple"] is True
    _, person = _field(result, "person")
    assert person.config["domain"] == ["person"]


async def test_person_unique_id_and_metric_defaults(hass: HomeAssistant, phone: Phone) -> None:
    result = await _submit_member(hass, phone.device_id, name="Sam Lee", person="person.sam")
    key, selector = _field(result, "shared_metrics")
    assert len(key.default()) == 31  # everything ticked by default
    assert {"value": "steps", "label": "Steps"} in selector.config["options"]

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {"shared_metrics": []}
    )
    entry = result["result"]
    assert entry.unique_id == "sam_lee"
    assert entry.data["person"] == "person.sam"
    assert len(entry.options[CONF_EXCLUDED]) == 31


async def test_options_keep_absent_exclusions(hass: HomeAssistant) -> None:
    phone = add_phone(
        hass,
        sensors={"daily_steps": "health_connect_steps", "heart_rate": "health_connect_heart_rate"},
    )
    entry = await _add_member(hass, phone.device_id, ["steps"])
    # "weight" was excluded earlier on another phone setup; must survive.
    hass.config_entries.async_update_entry(entry, options={CONF_EXCLUDED: ["heart_rate", "weight"]})
    await hass.async_block_till_done()

    result = await hass.config_entries.options.async_init(entry.entry_id)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"], {"shared_metrics": ["steps", "heart_rate"]}
    )
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert entry.options[CONF_EXCLUDED] == ["weight"]


async def test_options_form_defaults_to_current_shares(hass: HomeAssistant, phone: Phone) -> None:
    entry = await _add_member(hass, phone.device_id, ["steps", "weight"])
    result = await hass.config_entries.options.async_init(entry.entry_id)
    assert result["step_id"] == "init"
    key, _ = _field(result, "shared_metrics")
    assert sorted(key.default()) == ["steps", "weight"]


async def test_options_with_no_saved_exclusions(hass: HomeAssistant, phone: Phone) -> None:
    entry = MockConfigEntry(
        domain=DOMAIN,
        title="Sam",
        unique_id="sam",
        data={CONF_MEMBER_NAME: "Sam", CONF_DEVICES: [phone.device_id]},
    )
    entry.add_to_hass(hass)
    await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    result = await hass.config_entries.options.async_init(entry.entry_id)
    key, _ = _field(result, "shared_metrics")
    assert len(key.default()) == 31
