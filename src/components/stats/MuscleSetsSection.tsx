import { useMemo } from "react";
import { useExerciseCatalog } from "@/context/ExerciseCatalogContext";
import { muscleGroupLabels, type MuscleGroup } from "@/data/exercises";
import { normalizeExerciseName } from "@/utils/exerciseNames";
import { OTHER_GROUP, setsPerMuscleGroup } from "@/utils/muscleSets";
import type { Session } from "@/utils/statistics";

/** Sets per spiergroep deze week, met de vorige week als vergelijking. Verschijnt pas met sets in een van beide weken. */
export function MuscleSetsSection({ sessions, todayKey }: { sessions: Session[]; todayKey: string }) {
  const { all } = useExerciseCatalog();
  const rows = useMemo(() => {
    const byName = new Map(all.map((e) => [normalizeExerciseName(e.name), e.muscleGroup as string]));
    return setsPerMuscleGroup(sessions, todayKey, (n) => byName.get(n));
  }, [all, sessions, todayKey]);
  if (rows.length === 0) return null;
  const max = Math.max(...rows.map((r) => Math.max(r.thisWeek, r.lastWeek)), 1);
  const label = (g: string) => (g === OTHER_GROUP ? "Overig" : muscleGroupLabels[g as MuscleGroup] ?? g);

  return (
    <div className="p-4 rounded-2xl gradient-card border border-border space-y-3" data-testid="muscle-sets">
      <div>
        <h3 className="text-sm font-semibold text-foreground">Sets per spiergroep</h3>
        <p className="text-sm text-muted-foreground">Deze week (balk) tegenover vorige week (streepje).</p>
      </div>
      <ul className="space-y-2">
        {rows.map((r) => (
          <li key={r.group} className="flex items-center gap-3">
            <span className="w-24 shrink-0 text-sm text-foreground truncate">{label(r.group)}</span>
            <span
              className="relative flex-1 h-3 rounded-full bg-secondary/40"
              role="img"
              aria-label={`${label(r.group)}: ${r.thisWeek} sets deze week, ${r.lastWeek} vorige week`}
            >
              <span className="absolute inset-y-0 left-0 rounded-full bg-primary" style={{ width: `${(r.thisWeek / max) * 100}%` }} />
              {r.lastWeek > 0 && (
                <span className="absolute -inset-y-0.5 w-0.5 bg-foreground/70" style={{ left: `calc(${(r.lastWeek / max) * 100}% - 1px)` }} />
              )}
            </span>
            <span className="w-14 shrink-0 text-right text-sm font-semibold text-foreground">
              {r.thisWeek}
              <span className="text-xs font-normal text-muted-foreground"> / {r.lastWeek}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
