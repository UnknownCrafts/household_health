/** Daily totals from Home Assistant long-term statistics. */

import type { HomeAssistant } from "./types";

interface StatisticRow {
  start: number | string;
  change?: number | null;
}

type StatisticsResponse = Record<string, StatisticRow[] | undefined>;

/** Local-date key, e.g. "2026-12-06". */
export function dayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** The last `days` local days, oldest first, ending today. */
export function lastDays(days: number, now: Date): Date[] {
  return Array.from({ length: days }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    d.setDate(d.getDate() - (days - 1 - i));
    return d;
  });
}

/** Per entity, one value per day in `days` (0 when there's no statistic). */
export function toDailySeries(
  response: StatisticsResponse,
  entityIds: readonly string[],
  days: readonly Date[],
): number[][] {
  const keys = days.map(dayKey);
  return entityIds.map((entityId) => {
    const byDay = new Map<string, number>();
    for (const row of response[entityId] ?? []) {
      byDay.set(dayKey(new Date(row.start)), row.change ?? 0);
    }
    return keys.map((key) => byDay.get(key) ?? 0);
  });
}

/**
 * Fetch daily "change" statistics. Household Health daily totals are
 * total_increasing and reset at midnight, so a day's change is its total.
 */
export async function fetchDailyTotals(
  hass: HomeAssistant,
  entityIds: readonly string[],
  days: readonly Date[],
): Promise<number[][]> {
  const first = days[0];
  if (!first || entityIds.length === 0) return entityIds.map(() => []);
  const response = await hass.callWS<StatisticsResponse>({
    type: "recorder/statistics_during_period",
    start_time: first.toISOString(),
    statistic_ids: entityIds,
    period: "day",
    types: ["change"],
  });
  return toDailySeries(response, entityIds, days);
}
