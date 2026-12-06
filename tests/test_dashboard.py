"""Keep the example dashboard in sync with the integration."""

from __future__ import annotations

import re
from pathlib import Path

import yaml
from homeassistant.core import HomeAssistant
from homeassistant.helpers.template import Template
from homeassistant.util import slugify

from custom_components.household_health.metrics import METRICS

DASHBOARD = Path(__file__).parent.parent / "dashboards" / "household.yaml"
PEOPLE = ("sam", "alex")


def _cards(node):
    if isinstance(node, dict):
        if "type" in node and node.get("type") not in ("sections", "grid"):
            yield node
        for value in node.values():
            yield from _cards(value)
    elif isinstance(node, list):
        for item in node:
            yield from _cards(item)


def test_dashboard_entities_exist() -> None:
    text = DASHBOARD.read_text()
    names = {slugify(m.name) for m in METRICS}
    used = set(re.findall(r"sensor\.(?:sam|alex)_([a-z0-9_]+)", text))
    assert used, "dashboard references no sensors"
    assert used <= names, f"unknown sensors: {sorted(used - names)}"


async def test_markdown_templates_render(hass: HomeAssistant) -> None:
    hass.states.async_set(
        "sensor.sam_sleep",
        "420",
        {
            "source_updated": "2026-12-06T07:00:00+00:00",
            "stale": False,
            "stages": [
                {"stage": "deep", "start": "2026-12-06T01:00:00Z", "end": "2026-12-06T02:00:00Z"}
            ],
        },
    )
    hass.states.async_set("sensor.sam_steps", "100", {"stale": True})
    doc = yaml.safe_load(DASHBOARD.read_text())
    rendered = [
        Template(card["content"], hass).async_render(parse_result=False)
        for card in _cards(doc)
        if card["type"] == "markdown"
    ]
    assert rendered
    joined = "\n".join(rendered)
    assert "| Deep |" in joined
    assert "⚠️ stale" in joined
    assert "No stage data for last night." in joined  # alex has no data
