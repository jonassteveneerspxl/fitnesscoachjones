/** Aantal sets per spiergroep, deze week tegenover vorige week (zoals "sets per muscle group" in Heavy). */
import { addDaysToDateKey, toIsoWeekKey } from "@/utils/dates";
import { normalizeExerciseName } from "@/utils/exerciseNames";
import type { Session } from "@/utils/statistics";

export const OTHER_GROUP = "overig";

export interface MuscleSetRow {
  group: string;
  thisWeek: number;
  lastWeek: number;
}

/**
 * Telt de sets van krachtoefeningen en tijdoefeningen per spiergroep. Cardio heeft geen sets en telt niet mee.
 * `groupOf` geeft de spiergroep van een oefening op (genormaliseerde) naam; onbekend = "overig".
 * Rijen zonder sets in beide weken worden weggelaten; sortering: meeste sets deze week eerst.
 */
export function setsPerMuscleGroup(
  sessions: Session[],
  todayKey: string,
  groupOf: (normalizedName: string) => string | undefined
): MuscleSetRow[] {
  const thisKey = toIsoWeekKey(todayKey);
  const lastKey = toIsoWeekKey(addDaysToDateKey(todayKey, -7));
  const rows = new Map<string, MuscleSetRow>();
  for (const s of sessions) {
    if (s.weekKey !== thisKey && s.weekKey !== lastKey) continue;
    for (const e of s.workout.exercises) {
      if (e.kind === "cardio" || e.sets.length === 0) continue;
      const group = groupOf(normalizeExerciseName(e.exercise)) ?? OTHER_GROUP;
      const row = rows.get(group) ?? { group, thisWeek: 0, lastWeek: 0 };
      if (s.weekKey === thisKey) row.thisWeek += e.sets.length;
      else row.lastWeek += e.sets.length;
      rows.set(group, row);
    }
  }
  return [...rows.values()].sort((a, b) => b.thisWeek - a.thisWeek || b.lastWeek - a.lastWeek || a.group.localeCompare(b.group));
}
