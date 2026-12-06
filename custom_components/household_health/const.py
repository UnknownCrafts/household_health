"""Constants for Household Health."""

from __future__ import annotations

DOMAIN = "household_health"

CONF_MEMBER_NAME = "member_name"
CONF_DEVICES = "devices"
CONF_PERSON = "person"
CONF_EXCLUDED = "excluded_metrics"


# How often canonical sensors re-check staleness.
STALE_CHECK_MINUTES = 15
