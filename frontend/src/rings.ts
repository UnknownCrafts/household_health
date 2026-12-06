/** Activity ring maths. */

/** Fraction of the goal reached, clamped to 0..1. */
export function progress(value: number | undefined, goal: number): number {
  if (value === undefined || !(goal > 0)) return 0;
  return Math.min(Math.max(value / goal, 0), 1);
}

/** Whole-number percentage of the goal (not clamped, so 130% shows). */
export function percent(value: number | undefined, goal: number): number | undefined {
  if (value === undefined || !(goal > 0)) return undefined;
  return Math.round((value / goal) * 100);
}

export interface RingStroke {
  circumference: number;
  /** stroke-dashoffset that leaves `progress` of the ring drawn */
  offset: number;
}

export function ringStroke(radius: number, fraction: number): RingStroke {
  const circumference = 2 * Math.PI * radius;
  return { circumference, offset: circumference * (1 - fraction) };
}
