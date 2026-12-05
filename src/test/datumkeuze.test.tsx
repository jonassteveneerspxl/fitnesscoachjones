import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { WorkoutForm } from "@/components/WorkoutForm";
import { instantOnDate, toDateKey } from "@/utils/dates";

vi.mock("@/components/ExerciseSelector", () => ({
  ExerciseSelector: ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
    <input aria-label="Oefening" value={value} onChange={(e) => onChange(e.target.value)} />
  ),
}));

const BRU = "Europe/Brussels";

describe("instantOnDate", () => {
  it("geeft voor vandaag, de toekomst of een ongeldige datum gewoon het huidige moment", () => {
    const now = new Date("2026-12-05T10:00:00.000Z");
    expect(instantOnDate("2026-12-05", BRU, now)).toBe(now);
    expect(instantOnDate("2026-12-09", BRU, now)).toBe(now);
    expect(instantOnDate("kapot", BRU, now)).toBe(now);
  });

  it("geeft een moment op de gekozen dag, op hetzelfde uur van de dag", () => {
    const now = new Date("2026-12-05T10:00:00.000Z");
    const d = instantOnDate("2026-11-30", BRU, now);
    expect(toDateKey(d, BRU)).toBe("2026-11-30");
    expect(d.toISOString()).toBe("2026-11-30T10:00:00.000Z");
  });

  it("klopt ook over de zomertijdwissel heen en vlak na middernacht", () => {
    const now = new Date("2026-10-27T22:30:00.000Z"); // 23:30 in Brussel (wintertijd)
    expect(toDateKey(instantOnDate("2026-10-25", BRU, now), BRU)).toBe("2026-10-25");
    const early = new Date("2026-10-27T23:30:00.000Z"); // 00:30 op 28 oktober
    expect(toDateKey(instantOnDate("2026-10-24", BRU, early), BRU)).toBe("2026-10-24");
  });
});

describe("datumkeuze in het formulier", () => {
  beforeEach(() => localStorage.clear());
  const fill = () => {
    fireEvent.change(screen.getByLabelText("Oefening"), { target: { value: "Deadlift" } });
    fireEvent.change(screen.getAllByPlaceholderText("Gewicht")[0], { target: { value: "100" } });
    fireEvent.change(screen.getAllByPlaceholderText("Reps")[0], { target: { value: "5" } });
  };
  const save = () => fireEvent.click(screen.getByRole("button", { name: /training opslaan/i }));

  it("staat standaard op vandaag en geeft de gekozen datum mee bij opslaan", async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<WorkoutForm onSubmit={onSubmit} />);
    const input = screen.getByLabelText("Datum") as HTMLInputElement;
    expect(input.value).toBe(toDateKey(new Date(), Intl.DateTimeFormat().resolvedOptions().timeZone));
    expect(input.max).toBe(input.value);
    fill();
    fireEvent.change(input, { target: { value: "2026-11-30" } });
    save();
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][1]).toMatchObject({ date: "2026-11-30" });
  });

  it("na opslaan staat de datum weer op vandaag", async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<WorkoutForm onSubmit={onSubmit} />);
    const input = screen.getByLabelText("Datum") as HTMLInputElement;
    const today = input.value;
    fill();
    fireEvent.change(input, { target: { value: "2026-11-30" } });
    save();
    await waitFor(() => expect((screen.getByLabelText("Datum") as HTMLInputElement).value).toBe(today));
  });

  it("in bewerkmodus is er geen datumveld", () => {
    const w = {
      id: "w", userId: "u", date: "2026-11-10T10:00:00.000Z", startedAt: "2026-11-10T10:00:00.000Z", timeZone: BRU,
      trainingType: "Push", totalVolume: 500,
      exercises: [{ exercise: "Bench Press", sets: [{ setNumber: 1, weight: 100, reps: 5 }], volume: 500, estimated1RM: 117 }],
    };
    render(<WorkoutForm onSubmit={vi.fn()} initialWorkout={w as never} />);
    expect(screen.queryByLabelText("Datum")).toBeNull();
  });
});
