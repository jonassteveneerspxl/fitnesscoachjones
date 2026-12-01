import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { WorkoutForm } from "@/components/WorkoutForm";
import { toast } from "sonner";
import { makeExercise, makeWorkout } from "./factories";

vi.mock("@/components/ExerciseSelector", () => ({
  ExerciseSelector: ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
    <input aria-label="Oefening" value={value} onChange={(e) => onChange(e.target.value)} />
  ),
}));
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }) }));
vi.mock("@/components/ui/select", async () => await import("./nativeSelectMock"));

const warm = { exercise: "Wandelen", kind: "cardio" as const, cardio: { activity: "Wandelen", distanceKm: 0.8, durationSeconds: 600 }, sets: [], volume: 0, estimated1RM: 0 };
const lastPush = makeWorkout({ id: "p", trainingType: "Push", startedAt: "2026-11-10T10:00:00.000Z", exercises: [warm, makeExercise("Bench Press", [[80, 5], [80, 5]])] });
const save = () => fireEvent.click(screen.getByRole("button", { name: /training opslaan/i }));

describe("cardio bevestigd, krachtsets nog niet bevestigd", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  const start = () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<WorkoutForm onSubmit={onSubmit} history={[lastPush]} />);
    fireEvent.change(screen.getByLabelText("Trainingstype"), { target: { value: "Push" } });
    fireEvent.click(screen.getByRole("button", { name: "Gedaan" }));
    fireEvent.change(screen.getByLabelText("Oefening"), { target: { value: "Bench Press" } });
    return onSubmit;
  };

  it("slaat niet stilzwijgend alleen de cardio op, maar waarschuwt met de oefening erbij", () => {
    const onSubmit = start();
    save();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining("Bench Press"));
  });

  it("na het aanpassen van een set worden cardio en krachtoefening samen opgeslagen", async () => {
    const onSubmit = start();
    fireEvent.change(screen.getAllByPlaceholderText("Reps")[0], { target: { value: "6" } });
    save();
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0].map((e: { exercise: string; sets: unknown[] }) => [e.exercise, e.sets.length])).toEqual([["Wandelen", 0], ["Bench Press", 1]]);
  });
});
