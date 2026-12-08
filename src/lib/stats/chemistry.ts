export type ChemistryVerdictTier = "elite" | "reliable" | "irregular" | "low";

export interface ChemistryVerdictInfo {
  tier: ChemistryVerdictTier;
  label: string;
}

/**
 * Returns a group-size-aware chemistry hierarchy verdict in Spanish sentence case.
 * Requires at least 2 matches together; adapts wording for pairs (2), trios (3), and larger groups (4+).
 */
export function getChemistryVerdict(
  pct: number,
  matchesTogether: number,
  groupSize = 2
): ChemistryVerdictInfo | null {
  if (matchesTogether < 2) return null;
  if (pct >= 75) {
    const label =
      groupSize <= 2
        ? "Dupla de selección"
        : groupSize === 3
          ? "Tridente de selección"
          : "Equipo de selección";
    return { tier: "elite", label };
  }
  if (pct >= 55) {
    return { tier: "reliable", label: "Sociedad confiable" };
  }
  if (pct >= 35) {
    return { tier: "irregular", label: "Química irregular" };
  }
  return {
    tier: "low",
    label: groupSize <= 2 ? "Mejor de rivales" : "Mejor por separado",
  };
}
