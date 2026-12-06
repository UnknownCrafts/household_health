import type { HomeAssistant, HassEntityState } from "../src/types";

export interface FakeSensor {
  metric: string;
  state: string;
  attributes?: Record<string, unknown>;
}

/** A fake hass with Household Health members built from simple specs. */
export function fakeHass(
  members: Record<string, FakeSensor[]>,
  callWS: HomeAssistant["callWS"] = () => Promise.resolve({} as never),
): HomeAssistant {
  const hass: HomeAssistant = { states: {}, entities: {}, devices: {}, callWS };
  for (const [name, sensors] of Object.entries(members)) {
    const deviceId = `dev_${name.toLowerCase()}`;
    hass.devices[deviceId] = { id: deviceId, name };
    for (const s of sensors) {
      const entityId = `sensor.${name.toLowerCase()}_${s.metric}`;
      hass.entities[entityId] = {
        entity_id: entityId,
        device_id: deviceId,
        platform: "household_health",
        translation_key: s.metric,
      };
      hass.states[entityId] = state(entityId, s.state, s.attributes);
    }
  }
  return hass;
}

export function state(
  entityId: string,
  value: string,
  attributes: Record<string, unknown> = {},
): HassEntityState {
  return { entity_id: entityId, state: value, attributes };
}

/** Render a card element and wait for Lit to finish. */
export async function mount<T extends HTMLElement & { updateComplete: Promise<boolean> }>(
  el: T,
): Promise<T> {
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
}

export function shadow(el: HTMLElement): ShadowRoot {
  if (!el.shadowRoot) throw new Error("no shadow root");
  return el.shadowRoot;
}

/** The header text passed to a card's <ha-card>. */
export function header(el: HTMLElement): string {
  const card = shadow(el).querySelector<Element & { header?: string }>("ha-card");
  if (!card) throw new Error("no ha-card");
  return card.header ?? "";
}
