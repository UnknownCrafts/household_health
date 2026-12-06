/** Sleep stage timeline (hypnogram) layout. */

/** Display groups, top row first. */
export const STAGE_GROUPS = ["awake", "rem", "light", "deep"] as const;
export type StageGroup = (typeof STAGE_GROUPS)[number];

/**
 * Health Connect stage names (Android Companion app) -> display group.
 * "sleeping" and "unknown" have no stage detail; show them on the light row.
 */
const GROUP_OF: Record<string, StageGroup> = {
  awake: "awake",
  awake_in_bed: "awake",
  out_of_bed: "awake",
  rem: "rem",
  light: "light",
  sleeping: "light",
  unknown: "light",
  deep: "deep",
};

export interface Stage {
  stage: string;
  group: StageGroup;
  start: Date;
  end: Date;
}

export interface Segment extends Stage {
  row: number;
  x: number;
  width: number;
}

function toDate(value: unknown): Date | undefined {
  if (typeof value !== "string") return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

/** Validate the sensor's `stages` attribute; drop malformed entries. */
export function parseStages(raw: unknown): Stage[] {
  if (!Array.isArray(raw)) return [];
  const stages: Stage[] = [];
  for (const item of raw as unknown[]) {
    // Primitives destructure to undefined fields and are dropped below.
    const { stage, start, end } = (item ?? {}) as Record<string, unknown>;
    const startDate = toDate(start);
    const endDate = toDate(end);
    const group = typeof stage === "string" ? GROUP_OF[stage] : undefined;
    if (!group || !startDate || !endDate || endDate <= startDate) continue;
    stages.push({ stage: stage as string, group, start: startDate, end: endDate });
  }
  return stages.sort((a, b) => a.start.getTime() - b.start.getTime());
}

export type NonEmpty<T> = readonly [T, ...T[]];

export function isNonEmpty<T>(items: readonly T[]): items is NonEmpty<T> {
  return items.length > 0;
}

/** Start of the first stage and latest end of any stage. */
export function nightBounds(stages: NonEmpty<Stage>): { start: Date; end: Date } {
  return {
    start: stages[0].start,
    end: new Date(Math.max(...stages.map((s) => s.end.getTime()))),
  };
}

/** Position each stage on a timeline `width` units wide. */
export function layoutSegments(stages: NonEmpty<Stage>, width: number): Segment[] {
  const { start, end } = nightBounds(stages);
  const t0 = start.getTime();
  const span = end.getTime() - t0;
  return stages.map((s) => ({
    ...s,
    row: STAGE_GROUPS.indexOf(s.group),
    x: ((s.start.getTime() - t0) / span) * width,
    width: ((s.end.getTime() - s.start.getTime()) / span) * width,
  }));
}

/** Minutes spent in each display group. */
export function groupMinutes(stages: readonly Stage[]): Record<StageGroup, number> {
  const totals: Record<StageGroup, number> = { awake: 0, rem: 0, light: 0, deep: 0 };
  for (const s of stages) {
    totals[s.group] += (s.end.getTime() - s.start.getTime()) / 60_000;
  }
  return totals;
}
