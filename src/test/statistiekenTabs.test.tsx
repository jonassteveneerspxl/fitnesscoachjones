import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, fireEvent, cleanup, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Statistics from "@/pages/Statistics";
import { buildSessions } from "@/utils/statistics";
import { OTHER_GROUP, setsPerMuscleGroup } from "@/utils/muscleSets";
import { STORAGE_KEY_V2 } from "@/utils/workoutStorage";
import { makeExercise, makeWorkout } from "./factories";

const BRU = "Europe/Brussels";
const w = (id: string, iso: string, type: "Push" | "Legs", ex: ReturnType<typeof makeExercise>[]) =>
  makeWorkout({ id, startedAt: iso, timeZone: BRU, trainingType: type, exercises: ex });

const WORKOUTS = [
  w("1", "2026-03-02T10:00:00.000Z", "Push", [makeExercise("Bench Press", [[80, 5], [80, 5]])]),
  w("2", "2026-03-16T10:00:00.000Z", "Push", [makeExercise("Bench Press", [[90, 5], [90, 5], [90, 4]])]),
  w("3", "2026-03-17T10:00:00.000Z", "Legs", [makeExercise("Squat", [[100, 5]]), makeExercise("Mijn eigen ding", [[10, 10]])]),
];

describe("setsPerMuscleGroup", () => {
  it("telt sets per spiergroep, deze en vorige week, en zet onbekende oefeningen onder overig", () => {
    const { sessions } = buildSessions(WORKOUTS);
    const groups: Record<string, string> = { "bench press": "chest", squat: "quadriceps" };
    // 20 maart 2026 = vrijdag in week 12; 16-17 maart horen daarin, 2 maart is te oud.
    const rows = setsPerMuscleGroup(sessions, "2026-03-20", (n) => groups[n]);
    expect(rows).toEqual([
      { group: "chest", thisWeek: 3, lastWeek: 0 },
      { group: OTHER_GROUP, thisWeek: 1, lastWeek: 0 },
      { group: "quadriceps", thisWeek: 1, lastWeek: 0 },
    ]);
  });
});

describe("statistiekenpagina met tabs", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(
      STORAGE_KEY_V2,
      JSON.stringify({ schemaVersion: 2, savedAt: "2026-03-20T00:00:00.000Z", workouts: WORKOUTS, trash: [] })
    );
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-03-20T12:00:00.000Z"));
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  const renderPage = () => render(<MemoryRouter><Statistics /></MemoryRouter>);
  const openTab = (name: string) => fireEvent.mouseDown(screen.getByRole("tab", { name }), { button: 0 });

  it("opent op het overzicht met sets per spiergroep", async () => {
    renderPage();
    expect(await screen.findByTestId("muscle-sets")).toHaveTextContent("Chest");
  });

  it("'Per training' toont alleen de voortgang van het gekozen type", async () => {
    renderPage();
    await screen.findByRole("tab", { name: "Per training" });
    openTab("Per training");
    const section = await screen.findByTestId("type-section");
    // Het meest recente type (Legs) staat voorop gekozen.
    expect(within(section).getByRole("button", { name: "Legs" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(within(section).getByRole("button", { name: "Push" }));
    expect(within(section).getByText("Trainingen").parentElement).toHaveTextContent("2");
    expect(within(section).getByText(/Vooruitgang in Push/)).toBeInTheDocument();
    expect(within(section).getByRole("button", { name: /Bench Press: \+/ })).toBeInTheDocument();
    expect(within(section).queryByText(/Squat/)).not.toBeInTheDocument();
  });

  it("een oefening kiezen in 'Per training' springt naar de progressie in 'Oefeningen'", async () => {
    renderPage();
    await screen.findByRole("tab", { name: "Per training" });
    openTab("Per training");
    fireEvent.click(await screen.findByRole("button", { name: "Push" }));
    fireEvent.click(screen.getByRole("button", { name: /Bench Press: \+/ }));
    expect(await screen.findByText(/Progressie: Bench Press/i)).toBeInTheDocument();
  });
});
