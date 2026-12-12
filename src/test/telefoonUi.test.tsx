import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { WorkoutForm } from "@/components/WorkoutForm";

describe("snelheid op de telefoon", () => {
  beforeEach(() => localStorage.clear());

  it("'Oefening toevoegen' opent meteen de kiezer met de cursor in het zoekveld", async () => {
    render(<WorkoutForm onSubmit={vi.fn()} />);
    expect(screen.queryByPlaceholderText("Zoek oefening...")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /oefening toevoegen/i }));
    const search = await screen.findByPlaceholderText("Zoek oefening...");
    await waitFor(() => expect(document.activeElement).toBe(search));
  });

  it("een nieuwe set zet de cursor meteen in het herhalingenveld", async () => {
    render(<WorkoutForm onSubmit={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /set toevoegen/i }));
    await waitFor(() => expect(document.activeElement).toBe(screen.getAllByPlaceholderText("Reps")[1]));
  });
});
