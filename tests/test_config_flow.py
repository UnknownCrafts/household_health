"""Config and options flow tests."""

from __future__ import annotations

from homeassistant.config_entries import SOURCE_USER
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType

from custom_components.household_health.const import (
    CONF_DEVICES,
    CONF_EXCLUDED,
    CONF_MEMBER_NAME,
    DOMAIN,
)

from .conftest import Phone, add_phone


async def test_happy_path(hass: HomeAssistant, phone: Phone) -> None:
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    assert result["type"] is FlowResultType.FORM
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_MEMBER_NAME: "Sam", CONF_DEVICES: [phone.device_id]}
    )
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


async def test_no_health_sensors(hass: HomeAssistant) -> None:
    bare = add_phone(hass, sensors={})
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_MEMBER_NAME: "Sam", CONF_DEVICES: [bare.device_id]}
    )
    assert result["type"] is FlowResultType.FORM
    assert result["errors"] == {"base": "no_health_sensors"}


async def test_duplicate_name_aborts(hass: HomeAssistant, phone: Phone) -> None:
    for expected in (FlowResultType.FORM, FlowResultType.ABORT):
        result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
        result = await hass.config_entries.flow.async_configure(
            result["flow_id"], {CONF_MEMBER_NAME: "Sam", CONF_DEVICES: [phone.device_id]}
        )
        assert result["type"] is expected
        if expected is FlowResultType.FORM:
            await hass.config_entries.flow.async_configure(
                result["flow_id"], {"shared_metrics": ["steps"]}
            )


async def test_options_keep_absent_exclusions(hass: HomeAssistant) -> None:
    phone = add_phone(
        hass,
        sensors={"daily_steps": "health_connect_steps", "heart_rate": "health_connect_heart_rate"},
    )
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_MEMBER_NAME: "Sam", CONF_DEVICES: [phone.device_id]}
    )
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {"shared_metrics": ["steps"]}
    )
    entry = result["result"]
    # "weight" was excluded earlier on another phone setup; must survive.
    hass.config_entries.async_update_entry(entry, options={CONF_EXCLUDED: ["heart_rate", "weight"]})
    await hass.async_block_till_done()

    result = await hass.config_entries.options.async_init(entry.entry_id)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"], {"shared_metrics": ["steps", "heart_rate"]}
    )
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert entry.options[CONF_EXCLUDED] == ["weight"]


def _field(result, name):
    """(schema key, selector) for a form field."""
    for key, selector in result["data_schema"].schema.items():
        if key == name:
            return key, selector
    raise AssertionError(f"{name} not in form")


async def test_user_form_fields(hass: HomeAssistant, phone: Phone) -> None:
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    assert result["step_id"] == "user"
    _, devices = _field(result, CONF_DEVICES)
    assert devices.config["integration"] == "mobile_app"
    assert devices.config["multiple"] is True
    _, person = _field(result, "person")
    assert person.config["domain"] == ["person"]


async def test_error_keeps_what_was_typed(hass: HomeAssistant) -> None:
    bare = add_phone(hass, sensors={})
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_MEMBER_NAME: "Sam", CONF_DEVICES: [bare.device_id]}
    )
    key, _ = _field(result, CONF_MEMBER_NAME)
    assert key.description == {"suggested_value": "Sam"}


async def test_person_unique_id_and_metric_defaults(hass: HomeAssistant, phone: Phone) -> None:
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"],
        {CONF_MEMBER_NAME: "Sam Lee", CONF_DEVICES: [phone.device_id], "person": "person.sam"},
    )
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


async def test_options_form_defaults_to_current_shares(hass: HomeAssistant, phone: Phone) -> None:
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_MEMBER_NAME: "Sam", CONF_DEVICES: [phone.device_id]}
    )
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {"shared_metrics": ["steps", "weight"]}
    )
    entry = result["result"]
    await hass.async_block_till_done()

    result = await hass.config_entries.options.async_init(entry.entry_id)
    assert result["step_id"] == "init"
    key, _ = _field(result, "shared_metrics")
    assert sorted(key.default()) == ["steps", "weight"]


async def test_options_with_no_saved_exclusions(hass: HomeAssistant, phone: Phone) -> None:
    from pytest_homeassistant_custom_component.common import MockConfigEntry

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
