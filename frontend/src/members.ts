/** Find household members and read their sensors from `hass`. */

import type { HassEntityEntry, HomeAssistant } from "./types";

export const DOMAIN = "household_health";

export interface Member {
  deviceId: string;
  name: string;
  /** metric key (e.g. "steps") -> entity_id */
  entities: Partial<Record<string, string>>;
}

/**
 * Every Household Health sensor's translation key is its metric key and it
 * belongs to its member's device, so members are found without configuration,
 * keep working when entities are renamed, and include unavailable sensors
 * (Home Assistant hides state attributes while an entity is unavailable).
 */
export function discoverMembers(hass: HomeAssistant): Member[] {
  const byDevice = new Map<string, Member>();
  for (const [entityId, entry] of Object.entries(hass.entities)) {
    const sensor = memberSensor(entry);
    if (!sensor) continue;
    const member = byDevice.get(sensor.deviceId) ?? {
      deviceId: sensor.deviceId,
      name: deviceName(hass, sensor.deviceId),
      entities: {},
    };
    member.entities[sensor.metric] = entityId;
    byDevice.set(sensor.deviceId, member);
  }
  return [...byDevice.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** The device and metric of a Household Health sensor, if it is one. */
function memberSensor(
  entry: HassEntityEntry | undefined,
): { deviceId: string; metric: string } | undefined {
  const deviceId = entry?.device_id;
  const metric = entry?.translation_key;
  if (entry?.platform !== DOMAIN || !deviceId || !metric) return undefined;
  return { deviceId, metric };
}

function deviceName(hass: HomeAssistant, deviceId: string): string {
  const device = hass.devices[deviceId];
  return device?.name_by_user ?? device?.name ?? deviceId;
}

/** Keep only (and order by) the configured member names, if any. */
export function selectMembers(members: Member[], names?: readonly string[]): Member[] {
  if (!names?.length) return members;
  const wanted = names.map((n) => n.toLowerCase());
  return wanted
    .map((name) => members.find((m) => m.name.toLowerCase() === name))
    .filter((m): m is Member => m !== undefined);
}

/** Numeric state of a member's metric, or undefined if missing/unavailable. */
export function metricValue(
  hass: HomeAssistant,
  member: Member,
  metric: string,
): number | undefined {
  const entityId = member.entities[metric];
  const raw = entityId ? hass.states[entityId]?.state : undefined;
  if (!raw) return undefined;
  const value = Number(raw);
  return Number.isFinite(value) ? value : undefined;
}

/** An attribute of a member's metric sensor. */
export function metricAttribute(
  hass: HomeAssistant,
  member: Member,
  metric: string,
  attribute: string,
): unknown {
  const entityId = member.entities[metric];
  return entityId ? hass.states[entityId]?.attributes[attribute] : undefined;
}
