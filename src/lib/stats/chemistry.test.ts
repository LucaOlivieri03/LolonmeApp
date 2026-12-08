import { describe, expect, it } from "vitest";
import { getChemistryVerdict } from "./chemistry";

describe("getChemistryVerdict", () => {
  it("returns null when fewer than 2 matches were played together", () => {
    expect(getChemistryVerdict(100, 0, 2)).toBeNull();
    expect(getChemistryVerdict(100, 1, 3)).toBeNull();
  });

  it("adapts elite tier wording for pairs (2), trios (3), and larger groups (4+)", () => {
    expect(getChemistryVerdict(80, 4, 2)).toEqual({
      tier: "elite",
      label: "Dupla de selección",
    });
    expect(getChemistryVerdict(80, 4, 3)).toEqual({
      tier: "elite",
      label: "Tridente de selección",
    });
    expect(getChemistryVerdict(75, 4, 4)).toEqual({
      tier: "elite",
      label: "Equipo de selección",
    });
    expect(getChemistryVerdict(90, 5, 5)).toEqual({
      tier: "elite",
      label: "Equipo de selección",
    });
  });

  it("returns reliable and irregular tiers in Spanish sentence case", () => {
    expect(getChemistryVerdict(60, 5, 2)).toEqual({
      tier: "reliable",
      label: "Sociedad confiable",
    });
    expect(getChemistryVerdict(55, 5, 3)).toEqual({
      tier: "reliable",
      label: "Sociedad confiable",
    });
    expect(getChemistryVerdict(40, 5, 3)).toEqual({
      tier: "irregular",
      label: "Química irregular",
    });
  });

  it("adapts low tier wording for pairs vs 3+ player groups", () => {
    expect(getChemistryVerdict(20, 5, 2)).toEqual({
      tier: "low",
      label: "Mejor de rivales",
    });
    expect(getChemistryVerdict(20, 5, 3)).toEqual({
      tier: "low",
      label: "Mejor por separado",
    });
  });
});
