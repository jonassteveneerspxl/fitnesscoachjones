import { useMemo, useState } from "react";
import { ArrowDownRight, ArrowRight, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MetricChart } from "@/components/stats/MetricChart";
import { dayAxisLabel, formatKg } from "@/utils/format";
import { formatShortDate } from "@/utils/dates";
import { trainingTypeLabel } from "@/utils/trainingTypeLabel";
import { isValidRating } from "@/utils/rating";
import { exerciseTrends, recentRecords, type Session } from "@/utils/statistics";
import type { TrainingType } from "@/types/workout";

interface Props {
  sessions: Session[];
  todayKey: string;
  onSelectExercise: (exerciseKey: string) => void;
}

const trendText = (percent: number) => (Math.abs(percent) < 1 ? "gelijk" : `${percent > 0 ? "+" : "−"}${Math.abs(percent).toLocaleString("nl-BE")}%`);

/** Voortgang per soort training (Push, Pull, Legs…): kies een type en zie alleen daarvan de cijfers. */
export function TrainingTypeSection({ sessions, todayKey, onSelectExercise }: Props) {
  const types = useMemo(() => {
    const last = new Map<TrainingType, number>();
    for (const s of sessions) if (s.trainingType !== "Onbekend") last.set(s.trainingType, Math.max(last.get(s.trainingType) ?? 0, s.instantMs));
    return [...last.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
  }, [sessions]);
  const [picked, setPicked] = useState<TrainingType | null>(null);
  const type = picked && types.includes(picked) ? picked : types[0];

  const mine = useMemo(() => sessions.filter((s) => s.trainingType === type), [sessions, type]);
  const trends = useMemo(() => exerciseTrends(mine, todayKey, 8), [mine, todayKey]);
  const records = useMemo(() => recentRecords(mine, todayKey, 60), [mine, todayKey]);
  if (!type) {
    return (
      <p className="p-5 rounded-2xl gradient-card border border-border text-sm text-muted-foreground">
        Kies bij het loggen een trainingstype (bv. Push of Legs), dan zie je hier de voortgang per soort training.
      </p>
    );
  }

  const withVolume = mine.filter((s) => s.volume !== null);
  const avgVolume = withVolume.length ? Math.round(withVolume.reduce((a, s) => a + (s.volume as number), 0) / withVolume.length) : null;
  const ratings = mine.map((s) => s.workout.rating).filter(isValidRating);
  const avgRating = ratings.length ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10 : null;
  const chart = withVolume.map((s) => ({ label: dayAxisLabel(s.dateKey), tooltipLabel: formatShortDate(s.dateKey), value: s.volume }));

  return (
    <section className="space-y-4" aria-label="Per soort training" data-testid="type-section">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Soort training">
        {types.map((t) => (
          <Button key={t} type="button" size="sm" variant={t === type ? "default" : "outline"} aria-pressed={t === type} onClick={() => setPicked(t)}>
            {trainingTypeLabel(t)}
          </Button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Trainingen", value: String(mine.length) },
          { label: "Gem. volume", value: avgVolume === null ? "–" : formatKg(avgVolume) },
          { label: "Gem. cijfer", value: avgRating === null ? "–" : avgRating.toLocaleString("nl-BE") },
        ].map((k) => (
          <div key={k.label} className="p-3 rounded-xl gradient-card border border-border">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">{k.label}</p>
            <p className="text-xl font-bold text-foreground mt-1">{k.value}</p>
          </div>
        ))}
      </div>

      {chart.length >= 2 && (
        <div className="p-4 rounded-2xl gradient-card border border-border space-y-2">
          <h3 className="text-sm font-semibold text-foreground">Volume per {trainingTypeLabel(type)}-training</h3>
          <MetricChart kind="line" data={chart} name="Volume (kg)" ariaLabel={`Grafiek: volume per ${trainingTypeLabel(type)}-training in kg`} />
        </div>
      )}

      <div className="p-4 rounded-2xl gradient-card border border-border space-y-2">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Vooruitgang in {trainingTypeLabel(type)}</h3>
          <p className="text-xs text-muted-foreground">Geschat 1RM, laatste 8 weken: eerste tegenover laatste keer. Alleen oefeningen die je minstens 2 keer deed.</p>
        </div>
        {trends.length === 0 ? (
          <p className="text-sm text-muted-foreground py-2">Nog te weinig data voor deze soort training.</p>
        ) : (
          <ul className="divide-y divide-border">
            {trends.slice(0, 8).map((t) => {
              const Icon = t.direction === "up" ? ArrowUpRight : t.direction === "down" ? ArrowDownRight : ArrowRight;
              return (
                <li key={t.exerciseKey}>
                  <button
                    type="button"
                    className="w-full flex items-center gap-3 py-2 text-left hover:bg-secondary/40 rounded-lg px-1"
                    onClick={() => onSelectExercise(t.exerciseKey)}
                    aria-label={`${t.exerciseName}: ${trendText(t.percent)}. Toon progressie`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${t.direction === "up" ? "text-primary" : "text-muted-foreground"}`} />
                    <span className="flex-1 min-w-0 truncate text-sm text-foreground">{t.exerciseName}</span>
                    <span className="text-xs text-muted-foreground">{Math.round(t.firstE1RM)} → {Math.round(t.lastE1RM)} kg</span>
                    <span className="text-sm font-semibold text-foreground w-14 text-right">{trendText(t.percent)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {records.length > 0 && (
        <div className="p-4 rounded-2xl gradient-card border border-border space-y-2">
          <h3 className="text-sm font-semibold text-foreground">Recente records</h3>
          <ul className="divide-y divide-border">
            {records.slice(0, 5).map((r) => (
              <li key={r.exerciseKey} className="flex items-center gap-3 py-2">
                <span className="flex-1 min-w-0">
                  <span className="block truncate text-sm text-foreground">{r.exerciseName}</span>
                  <span className="block text-xs text-muted-foreground">{r.weight} kg × {r.reps} · {formatShortDate(r.dateKey)}</span>
                </span>
                <span className="text-xs text-muted-foreground">{Math.round(r.previousE1RM)} → {Math.round(r.e1RM)} kg</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
