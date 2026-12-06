/** Registers the Household Health Lovelace cards. */

import { HouseholdHealthCard } from "./household-health-card";
import { HouseholdHealthSleepCard } from "./sleep-card";

interface CustomCardEntry {
  type: string;
  name: string;
  description: string;
  preview?: boolean;
}

declare global {
  interface Window {
    customCards?: CustomCardEntry[];
  }
}

const CARDS: [string, CustomElementConstructor, string, string][] = [
  [
    "household-health-card",
    HouseholdHealthCard,
    "Household Health",
    "Everyone's steps, sleep and energy rings side by side, with a daily steps chart.",
  ],
  [
    "household-health-sleep-card",
    HouseholdHealthSleepCard,
    "Household Health sleep",
    "Last night's sleep stages as a timeline.",
  ],
];

export function registerCards(): void {
  window.customCards ??= [];
  for (const [tag, element, name, description] of CARDS) {
    if (customElements.get(tag)) continue;
    customElements.define(tag, element);
    window.customCards.push({ type: tag, name, description, preview: true });
  }
}

registerCards();
