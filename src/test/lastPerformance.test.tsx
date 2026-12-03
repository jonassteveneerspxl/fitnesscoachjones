import React from "react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { WorkoutForm } from "@/components/WorkoutForm";
import { findLastPerformance, findLastWorkout } from "@/utils/lastPerformance";
import { makeExercise, makeWorkout } from "./factories";

vi.mock("@/components/ExerciseSelector", () => ({
  ExerciseSelector: ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
    <input aria-label="Oefening" value={value} onChange={(e) => onChange(e.target.value)} />
  ),
}));
vi.mock("@/components/ui/select", async () => await import("./nativeSelectMock"));

const older = makeWorkout({
  id: "a",
  startedAt: "2026-10-06T10:00:00.000Z",
  exercises: [makeExercise("Skull Crushers", [[30, 10], [30, 10]])],
});
const newer = makeWorkout({
  id: "b",
  startedAt: "2026-10-13T10:00:00.000Z",
  exercises: [makeExercise("skull-crushers", [[40, 10], [40, 9], [40, 8]]), makeExercise("Bench Press", [[80, 5]])],
});

describe("findLastPerformance", () => {
  it("neemt de meest recente keer, ook als de lijst niet gesorteerd is, en vergelijkt genormaliseerd", () => {
    const last = findLastPerformance([newer, older], "Skull Crushers");
    expect(last?.workoutId).toBe("b");
    expect(last?.sets).toEqual([{ weight: 40, reps: 10 }, { weight: 40, reps: 9 }, { weight: 40, reps: 8 }]);
    expect(last?.volume).toBe(1080);
    expect(findLastPerformance([older, newer], "Skull Crushers")?.workoutId).toBe("b");
  });
  it("geeft null zonder geschiedenis, bij een lege naam of voor een andere oefening", () => {
    expect(findLastPerformance([], "Skull Crushers")).toBeNull();
    expect(findLastPerformance([older], "")).toBeNull();
    expect(findLastPerformance([older], "Deadlift")).toBeNull();
  });
  it("slaat workouts zonder geldige starttijd en zonder geldige sets over en kan één workout uitsluiten", () => {
    const undated = makeWorkout({ id: "u", startedAt: null, exercises: [makeExercise("Skull Crushers", [[99, 9]])] });
    const empty = makeWorkout({ id: "e", startedAt: "2026-10-20T10:00:00.000Z", exercises: [makeExercise("Skull Crushers", [[0, 0]])] });
    expect(findLastPerformance([undated, empty, older], "Skull Crushers")?.workoutId).toBe("a");
    expect(findLastPerformance([older, newer], "Skull Crushers", { excludeId: "b" })?.workoutId).toBe("a");
  });
});

const values = (placeholder: string) => (screen.getAllByPlaceholderText(placeholder) as HTMLInputElement[]).map((i) => i.value);
const pick = (name: string) => fireEvent.change(screen.getByLabelText("Oefening"), { target: { value: name } });

describe("vorige keer in het formulier", () => {
  beforeEach(() => localStorage.clear());

  it("vult de sets in met de vorige keer en toont gewichten en volume", () => {
    render(<WorkoutForm onSubmit={vi.fn()} history={[older, newer]} />);
    pick("Skull Crushers");
    expect(values("Gewicht")).toEqual(["40", "40", "40"]);
    expect(values("Reps")).toEqual(["10", "9", "8"]);
    const hint = screen.getByTestId("last-performance").textContent ?? "";
    expect(hint).toContain("40 kg × 10");
    expect(hint).toContain("1.080 kg");
    // De voorgevulde sets tellen meteen mee.
    expect(hint).toContain("gelijk aan vorige keer");
  });

  it("laat zien hoeveel je boven of onder vorige keer zit terwijl je invult", () => {
    render(<WorkoutForm onSubmit={vi.fn()} history={[newer]} />);
    pick("Skull Crushers");
    fireEvent.change(screen.getAllByPlaceholderText("Reps")[2], { target: { value: "10" } });
    expect(screen.getByTestId("last-performance").textContent).toContain("+80 kg boven vorige keer");
    fireEvent.change(screen.getAllByPlaceholderText("Reps")[2], { target: { value: "5" } });
    expect(screen.getByTestId("last-performance").textContent).toContain("nog 120 kg te gaan");
  });

  it("overschrijft nooit wat je zelf al hebt ingevuld, en je kunt de vorige keer alsnog overnemen", () => {
    render(<WorkoutForm onSubmit={vi.fn()} history={[newer]} />);
    fireEvent.change(screen.getAllByPlaceholderText("Gewicht")[0], { target: { value: "25" } });
    pick("Skull Crushers");
    expect(values("Gewicht")).toEqual(["25"]);
    fireEvent.click(screen.getByRole("button", { name: /vorige keer overnemen/i }));
    expect(values("Gewicht")).toEqual(["40", "40", "40"]);
    expect(screen.queryByRole("button", { name: /vorige keer overnemen/i })).toBeNull();
  });

  it("wisselen naar een oefening zonder geschiedenis haalt de overgenomen waarden weer weg", () => {
    render(<WorkoutForm onSubmit={vi.fn()} history={[newer]} />);
    pick("Skull Crushers");
    pick("Deadlift");
    expect(values("Gewicht")).toEqual([""]);
    expect(screen.queryByTestId("last-performance")).toBeNull();
  });

  it("wisselen naar een andere oefening met geschiedenis neemt die over", () => {
    render(<WorkoutForm onSubmit={vi.fn()} history={[newer]} />);
    pick("Skull Crushers");
    pick("Bench Press");
    expect(values("Gewicht")).toEqual(["80"]);
    expect(values("Reps")).toEqual(["5"]);
  });

  it("zonder history en in bewerkmodus verandert er niets", () => {
    const { unmount } = render(<WorkoutForm onSubmit={vi.fn()} />);
    pick("Skull Crushers");
    expect(values("Gewicht")).toEqual([""]);
    unmount();
    render(<WorkoutForm onSubmit={vi.fn()} history={[older, newer]} initialWorkout={older} />);
    expect(screen.queryByTestId("last-performance")).toBeNull();
    expect(values("Gewicht")).toEqual(["30", "30"]);
  });

  it("een template begint bij de vorige keer", async () => {
    render(<WorkoutForm onSubmit={vi.fn()} history={[newer]} />);
    fireEvent.click(screen.getByRole("button", { name: /kies een schema/i }));
    fireEvent.click(await waitFor(() => screen.getByRole("button", { name: /push day - advanced/i })));
    // Eerste oefening van het template is Bench Press: sets van vorige keer (1 set × 80 kg).
    expect(values("Gewicht")).toEqual(["80"]);
  });
});

describe("vorige keer per set", () => {
  it("toont per setrij wat je die set vorige keer deed, alleen waar een vorige set bestaat", () => {
    render(<WorkoutForm onSubmit={vi.fn()} history={[newer]} />);
    pick("Skull Crushers");
    fireEvent.click(screen.getByRole("button", { name: /set toevoegen/i }));
    const hints = screen.getAllByTestId("previous-set").map((e) => e.textContent);
    expect(hints).toEqual(["Vorige: 40 kg × 10", "Vorige: 40 kg × 9", "Vorige: 40 kg × 8"]);
    expect(screen.getAllByPlaceholderText("Gewicht")).toHaveLength(4);
  });
});

describe("voorgevulde sets", () => {
  const onSubmit = vi.fn().mockResolvedValue(true);
  beforeEach(() => {
    localStorage.clear();
    onSubmit.mockClear();
  });
  const save = () => fireEvent.click(screen.getByRole("button", { name: /training opslaan/i }));

  it("sets van vorige keer worden opgeslagen zoals ze er staan, genummerd vanaf 1", async () => {
    render(<WorkoutForm onSubmit={onSubmit} history={[newer]} />);
    pick("Skull Crushers");
    save();
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0][0].sets).toEqual([
      { setNumber: 1, weight: 40, reps: 10 },
      { setNumber: 2, weight: 40, reps: 9 },
      { setNumber: 3, weight: 40, reps: 8 },
    ]);
  });

  it("een set die je niet deed verwijder je; de rest wordt opgeslagen en opnieuw genummerd", async () => {
    render(<WorkoutForm onSubmit={onSubmit} history={[newer]} />);
    pick("Skull Crushers");
    fireEvent.click(screen.getByRole("button", { name: /set 2 verwijderen/i }));
    save();
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0][0].sets).toEqual([
      { setNumber: 1, weight: 40, reps: 10 },
      { setNumber: 2, weight: 40, reps: 8 },
    ]);
  });

  it("een nieuwe oefening kiezen vervangt onaangeraakte voorgevulde sets, maar nooit wat je zelf aanpaste", () => {
    render(<WorkoutForm onSubmit={onSubmit} history={[newer]} />);
    pick("Skull Crushers");
    pick("Bench Press");
    expect(values("Gewicht")).not.toEqual(["40", "40", "40"]);
    fireEvent.change(screen.getAllByPlaceholderText("Reps")[0], { target: { value: "12" } });
    pick("Deadlift");
    expect(values("Reps")[0]).toBe("12");
  });

  it("sets zonder voorstel (zelf getypt) tellen direct mee", async () => {
    render(<WorkoutForm onSubmit={onSubmit} />);
    pick("Deadlift");
    fireEvent.change(screen.getAllByPlaceholderText("Gewicht")[0], { target: { value: "100" } });
    fireEvent.change(screen.getAllByPlaceholderText("Reps")[0], { target: { value: "5" } });
    save();
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0][0].sets).toEqual([{ setNumber: 1, weight: 100, reps: 5 }]);
  });

  it("cardio bevestigd en voorgevulde krachtsets: alles wordt samen opgeslagen", async () => {
    const warm = { exercise: "Wandelen", kind: "cardio" as const, cardio: { activity: "Wandelen", distanceKm: 0.8, durationSeconds: 600 }, sets: [], volume: 0, estimated1RM: 0 };
    const push = makeWorkout({ id: "w", trainingType: "Push", startedAt: "2026-11-10T10:00:00.000Z", exercises: [warm, makeExercise("Bench Press", [[80, 5], [80, 5]])] });
    render(<WorkoutForm onSubmit={onSubmit} history={[push]} />);
    fireEvent.change(screen.getByLabelText("Trainingstype"), { target: { value: "Push" } });
    fireEvent.click(screen.getByRole("button", { name: "Gedaan" }));
    pick("Bench Press");
    save();
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0].map((e: { exercise: string; sets: unknown[] }) => [e.exercise, e.sets.length])).toEqual([["Wandelen", 0], ["Bench Press", 2]]);
  });

  it("het concept bewaart de voorgevulde sets", () => {
    const a = render(<WorkoutForm onSubmit={onSubmit} history={[newer]} />);
    pick("Skull Crushers");
    a.unmount();
    render(<WorkoutForm onSubmit={onSubmit} history={[newer]} />);
    expect(values("Reps")).toEqual(["10", "9", "8"]);
  });
});

describe("snelstart", () => {
  const pull = makeWorkout({
    id: "p",
    trainingType: "Pull",
    startedAt: "2026-10-15T10:00:00.000Z",
    exercises: [makeExercise("Barbell Row", [[60, 8], [60, 8]]), makeExercise("Lat Pulldown", [[50, 10]])],
  });
  beforeEach(() => localStorage.clear());

  it("findLastWorkout kiest de laatste van het type, of de laatste overall bij Custom", () => {
    const push = makeWorkout({ id: "q", trainingType: "Push", startedAt: "2026-10-20T10:00:00.000Z" });
    expect(findLastWorkout([pull, push], "Pull")?.id).toBe("p");
    expect(findLastWorkout([pull, push], "Custom")?.id).toBe("q");
    expect(findLastWorkout([pull, push], "Legs")).toBeNull();
    expect(findLastWorkout([], "Pull")).toBeNull();
  });

  it("laadt de oefeningen van de laatste workout met de sets van vorige keer ingevuld", () => {
    render(<WorkoutForm onSubmit={vi.fn()} history={[pull]} />);
    fireEvent.change(screen.getByLabelText("Trainingstype"), { target: { value: "Pull" } });
    fireEvent.click(screen.getByRole("button", { name: /zelfde als vorige pull/i }));
    expect((screen.getByLabelText("Oefening") as HTMLInputElement).value).toBe("Barbell Row");
    expect(values("Gewicht")).toEqual(["60", "60"]);
    expect(screen.queryByRole("button", { name: /zelfde als/i })).toBeNull();
  });

  it("verdwijnt zodra je zelf iets invult en in bewerkmodus", () => {
    const { unmount } = render(<WorkoutForm onSubmit={vi.fn()} history={[pull]} />);
    expect(screen.getByRole("button", { name: /zelfde als laatste workout/i })).toBeTruthy();
    fireEvent.change(screen.getAllByPlaceholderText("Gewicht")[0], { target: { value: "20" } });
    expect(screen.queryByRole("button", { name: /zelfde als/i })).toBeNull();
    unmount();
    localStorage.clear();
    render(<WorkoutForm onSubmit={vi.fn()} history={[pull]} initialWorkout={pull} />);
    expect(screen.queryByRole("button", { name: /zelfde als/i })).toBeNull();
  });
});


import { suggestNextTarget, REP_CEILING } from "@/utils/lastPerformance";
import type { LastPerformance } from "@/utils/lastPerformance";

describe("volgende keer proberen", () => {
  const last = (sets: LastPerformance["sets"]): LastPerformance => ({ workoutId: "x", startedAt: "2026-10-01T10:00:00.000Z", timeZone: "UTC", sets, volume: 0, maxWeight: 0 });

  it("stelt één rep meer voor op je beste werkset", () => {
    expect(suggestNextTarget(last([{ weight: 80, reps: 6 }, { weight: 100, reps: 2 }, { weight: 80, reps: 8 }]))).toEqual({ weight: 100, reps: 3, kind: "reps" });
  });
  it("stelt iets zwaarder voor als je al op de bovenkant van het herhalingsbereik zat", () => {
    expect(suggestNextTarget(last([{ weight: 30, reps: REP_CEILING }]))).toEqual({ weight: 32.5, reps: 8, kind: "weight" });
  });
  it("geeft niets zonder sets of zonder gewicht", () => {
    expect(suggestNextTarget(last([]))).toBeNull();
    expect(suggestNextTarget(last([{ weight: 0, reps: 10 }]))).toBeNull();
  });
  it("het formulier toont het voorstel naast vorige keer", () => {
    const prev = makeWorkout({ id: "t", startedAt: "2026-10-13T10:00:00.000Z", exercises: [makeExercise("Skull Crushers", [[30, 10], [30, 9]])] });
    render(<WorkoutForm onSubmit={vi.fn()} history={[prev]} />);
    pick("Skull Crushers");
    expect(screen.getByTestId("next-target").textContent).toContain("30 kg × 11");
  });
});
