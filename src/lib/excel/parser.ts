import ExcelJS from "exceljs";
import type {
  Announcement,
  CalendarEvent,
  CupEdition,
  CupRound,
  CupTie,
  FundMonth,
  FundPayment,
  FundTransaction,
  Match,
  MatchModality,
  MatchPlayer,
  MatchType,
  Player,
  PlayerAlias,
  PlayerTitle,
  Season,
  TournamentDataset,
} from "@/lib/types/domain";
import {
  normalizePlayerName,
  parseCupCaptainCell,
  parseSpanishDate,
  playerSlug,
} from "./normalize";

function cellText(cell: ExcelJS.Cell): string {
  const v = cell.value;
  if (v === null || v === undefined) return "";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "object") {
    if ("result" in v) {
      const r = v.result;
      if (r === null || r === undefined) return "";
      if (r instanceof Date) return r.toISOString().slice(0, 10);
      if (typeof r === "object") return "";
      return String(r).trim();
    }
    if ("richText" in v && Array.isArray(v.richText)) {
      return v.richText.map((x) => x.text).join("").trim();
    }
    return "";
  }
  return String(v).trim();
}

function cellNumber(cell: ExcelJS.Cell): number | null {
  const txt = cellText(cell);
  if (!txt) return null;
  const n = Number(txt.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

function inferModality(teamASize: number, teamBSize: number, matchType: MatchType): MatchModality {
  if (matchType === "special_f11") return "F11";
  const maxTeam = Math.max(teamASize, teamBSize);
  if (maxTeam >= 9) return "F11";
  if (maxTeam === 7) return "F7";
  if (maxTeam === 6) return "F6";
  return "F5";
}

function isIntegerString(s: string): boolean {
  return /^\d+$/.test(s.trim());
}

function isMatchHeader(col1: string, col2: string): { matchNumber: number; label: string } | null {
  const c1 = col1.trim();
  if (!c1) return null;

  // Simple integer match number (e.g. "1", "22", "45")
  if (isIntegerString(c1)) {
    // Make sure col2 looks like a date (not another score integer!)
    if (col2 && !isIntegerString(col2)) {
      return { matchNumber: Number(c1), label: c1 };
    }
    return null;
  }

  // Cup match header (e.g. "22: Fase Previa - ida", "27: Cuartos - Ida")
  const cupHeader = c1.match(/^(\d+)\s*:\s*(.+)$/);
  if (cupHeader) {
    return { matchNumber: Number(cupHeader[1]), label: cupHeader[2].trim() };
  }

  return null;
}

class PlayerRegistry {
  players = new Map<string, Player>();
  aliases = new Map<string, PlayerAlias>();
  starsSeen = new Map<string, number>();

  getOrCreate(rawName: string): { playerId: string; isCaptain: boolean; note: string | null } | null {
    const trimmed = rawName.trim();
    if (!trimmed) return null;

    const norm = normalizePlayerName(trimmed);
    if (!norm.canonicalName) return null;

    // Filter out non-player header/score/summary noise
    if (isIntegerString(norm.canonicalName)) return null;
    if (
      /^(f11|liga|copa|lolonmebol|descanso|partido|mvp|total|totales|subtotal|subtotales|rendimiento|rendimientos|gasto|gastos|premio|premios|saldo|pozo|cuota|cuotas|mes|jugador|jugadores|promedio|calificaciones)/i.test(
        norm.canonicalName
      )
    ) {
      return null;
    }

    const id = playerSlug(norm.canonicalName);
    if (!id) return null;

    if (!this.players.has(id)) {
      this.players.set(id, {
        id,
        displayName: norm.canonicalName,
        role: "player",
        isActive: true,
      });
    }

    if (norm.starsCount > (this.starsSeen.get(id) ?? 0)) {
      this.starsSeen.set(id, norm.starsCount);
    }

    if (!this.aliases.has(trimmed)) {
      this.aliases.set(trimmed, {
        id: `alias-${this.aliases.size + 1}`,
        playerId: id,
        rawName: trimmed,
      });
    }

    return { playerId: id, isCaptain: norm.isCaptain, note: norm.note };
  }
}

interface ColumnPairSpec {
  colA: number;
  colB: number;
  matchType: MatchType;
  isDrawColumn: boolean;
  countsForLeague: boolean;
}

function parseFechasSheet(
  ws: ExcelJS.Worksheet,
  season: Season,
  registry: PlayerRegistry,
  calendarEvents: CalendarEvent[]
): Match[] {
  const matches: Match[] = [];
  const headerRow = ws.getRow(1);
  const colSpecs: ColumnPairSpec[] = [];
  let mvpColStart = -1;
  let restCol = -1;

  // Detect column blocks from row 1 headers
  for (let c = 1; c <= ws.columnCount; c++) {
    const h = cellText(headerRow.getCell(c)).toLowerCase();
    if (!h) continue;

    if (h.startsWith("mvp") && mvpColStart === -1) {
      mvpColStart = c;
      continue;
    }
    if (h.includes("descanso") && restCol === -1) {
      restCol = c;
      continue;
    }

    // Only process left column of each 2-column pair
    const prevH = c > 1 ? cellText(headerRow.getCell(c - 1)).toLowerCase() : "";
    if (h === prevH) continue;

    if (h.includes("f11")) {
      colSpecs.push({
        colA: c,
        colB: c + 1,
        matchType: "special_f11",
        isDrawColumn: false,
        countsForLeague: season.year === 2025, // Historical exception: F11 Aniversario 2025 counts for League
      });
    } else if (h.includes("lolonmebol")) {
      colSpecs.push({
        colA: c,
        colB: c + 1,
        matchType: "lolonmebol",
        isDrawColumn: false,
        countsForLeague: false,
      });
    } else if (h.includes("copa")) {
      colSpecs.push({
        colA: c,
        colB: c + 1,
        matchType: "cup",
        isDrawColumn: h.includes("empate"),
        countsForLeague: true,
      });
    } else if (h.includes("liga")) {
      colSpecs.push({
        colA: c,
        colB: c + 1,
        matchType: "league",
        isDrawColumn: h.includes("empate"),
        countsForLeague: true,
      });
    }
  }

  // Parse MVPs lookup: matchNumber -> playerIds[]
  const mvpsByMatchNumber = new Map<number, string[]>();
  if (mvpColStart !== -1) {
    for (let r = 2; r <= ws.rowCount; r++) {
      const numStr = cellText(ws.getRow(r).getCell(mvpColStart));
      if (!isIntegerString(numStr)) continue;
      const mNum = Number(numStr);
      const ids: string[] = [];
      for (let offset = 1; offset <= 2; offset++) {
        const rawMvp = cellText(ws.getRow(r).getCell(mvpColStart + offset));
        if (!rawMvp) continue;
        const reg = registry.getOrCreate(rawMvp);
        if (reg) ids.push(reg.playerId);
      }
      if (ids.length > 0) {
        mvpsByMatchNumber.set(mNum, ids);
      }
    }
  }

  // Parse Rest / Postponed calendar events
  if (restCol !== -1) {
    let currentType: "rest" | "postponed" = "rest";
    for (let r = 2; r <= ws.rowCount; r++) {
      const txt = cellText(ws.getRow(r).getCell(restCol));
      if (!txt) continue;
      if (txt.toLowerCase().includes("aplazad")) {
        currentType = "postponed";
        continue;
      }
      if (txt.toLowerCase().includes("descanso")) {
        currentType = "rest";
        continue;
      }
      const dateStr = parseSpanishDate(txt, season.year);
      calendarEvents.push({
        id: `cal-${season.year}-${currentType}-${r}`,
        seasonId: season.id,
        title: currentType === "rest" ? "Fecha de Descanso" : "Partido Aplazado",
        eventDate: dateStr,
        eventType: currentType,
      });
    }
  }

  // Parse each 2-column match block
  for (const spec of colSpecs) {
    let currentF11Title = cellText(headerRow.getCell(spec.colA));
    let r = 2;
    while (r <= ws.rowCount) {
      const c1 = cellText(ws.getRow(r).getCell(spec.colA));
      const c2 = cellText(ws.getRow(r).getCell(spec.colB));

      // Special F11 sub-header inside the F11 column (e.g. "F11 Oktubre | F11 Oktubre")
      if (spec.matchType === "special_f11" && c1.toLowerCase().startsWith("f11")) {
        currentF11Title = c1;
        r++;
        continue;
      }

      const header = isMatchHeader(c1, c2);
      const isSpecialDateRow =
        spec.matchType === "special_f11" && !c1 && Boolean(c2);

      if (!header && !isSpecialDateRow) {
        r++;
        continue;
      }

      const matchNumber = header ? header.matchNumber : null;
      const matchDate = parseSpanishDate(c2, season.year);
      const notes =
        header && header.label !== String(header.matchNumber)
          ? header.label
          : spec.matchType === "special_f11"
            ? currentF11Title
            : null;

      let teamAScore: number | null = null;
      let teamBScore: number | null = null;
      const players: MatchPlayer[] = [];
      const matchId = `m-${season.year}-${spec.matchType}-${matchNumber ?? `r${r}`}-${spec.isDrawColumn ? "d" : "w"}`;

      let cursor = r + 1;
      // Check if cursor row is a score row or cup captain+score row
      if (cursor <= ws.rowCount) {
        const s1 = cellText(ws.getRow(cursor).getCell(spec.colA));
        const s2 = cellText(ws.getRow(cursor).getCell(spec.colB));

        if (isIntegerString(s1) && isIntegerString(s2)) {
          teamAScore = Number(s1);
          teamBScore = Number(s2);
          cursor++;
        } else if (
          spec.matchType === "special_f11" &&
          /^\d+\s*\(\d+\)$/.test(s1) &&
          /^\d+\s*\(\d+\)$/.test(s2)
        ) {
          // e.g. "2 (3) | 2 (0)" penalty shootout
          teamAScore = Number(s1.match(/^(\d+)/)?.[1] ?? 0);
          teamBScore = Number(s2.match(/^(\d+)/)?.[1] ?? 0);
          cursor++;
        } else if (spec.matchType === "cup" && s1 && s2) {
          const capA = parseCupCaptainCell(s1);
          const capB = parseCupCaptainCell(s2);
          if (capA.score !== null && capB.score !== null) {
            teamAScore = capA.score;
            teamBScore = capB.score;
            const regA = registry.getOrCreate(capA.canonicalName);
            const regB = registry.getOrCreate(capB.canonicalName);
            if (regA) {
              players.push({
                id: `${matchId}-${regA.playerId}`,
                matchId,
                playerId: regA.playerId,
                team: "A",
                isCupCaptain: true,
                goals: 0,
                assists: 0,
                adminRating: null,
                isMvp: false,
              });
            }
            if (regB) {
              players.push({
                id: `${matchId}-${regB.playerId}`,
                matchId,
                playerId: regB.playerId,
                team: "B",
                isCupCaptain: true,
                goals: 0,
                assists: 0,
                adminRating: null,
                isMvp: false,
              });
            }
            cursor++;
          }
        }
      }

      // Collect player rows until blank row or next match header
      while (cursor <= ws.rowCount) {
        const p1 = cellText(ws.getRow(cursor).getCell(spec.colA));
        const p2 = cellText(ws.getRow(cursor).getCell(spec.colB));

        if (!p1 && !p2) break;
        if (isMatchHeader(p1, p2)) break;
        if (spec.matchType === "special_f11" && p1.toLowerCase().startsWith("f11")) break;

        for (const [raw, team] of [
          [p1, "A"],
          [p2, "B"],
        ] as const) {
          if (!raw) continue;
          const reg = registry.getOrCreate(raw);
          if (!reg) continue;
          // Ignore non-playing attendees like "(asador)"
          if (reg.note && reg.note.toLowerCase().includes("asador")) continue;
          if (players.some((p) => p.playerId === reg.playerId)) continue;

          players.push({
            id: `${matchId}-${reg.playerId}`,
            matchId,
            playerId: reg.playerId,
            team,
            isCupCaptain: reg.isCaptain,
            goals: 0,
            assists: 0,
            adminRating: null,
            isMvp: false,
          });
        }
        cursor++;
      }

      if (players.length > 0) {
        // Attach MVPs by match number
        if (matchNumber !== null) {
          const mvpIds = mvpsByMatchNumber.get(matchNumber) ?? [];
          for (const mp of players) {
            if (mvpIds.includes(mp.playerId)) {
              mp.isMvp = true;
            }
          }
        }

        const teamACount = players.filter((p) => p.team === "A").length;
        const teamBCount = players.filter((p) => p.team === "B").length;

        const resultOutcome: "A" | "B" | "draw" | null =
          teamAScore !== null && teamBScore !== null
            ? teamAScore > teamBScore
              ? "A"
              : teamBScore > teamAScore
                ? "B"
                : "draw"
            : spec.isDrawColumn
              ? "draw"
              : "A"; // In LOLONMEBOL Excel, left column is always Winner when not in Empates column

        matches.push({
          id: matchId,
          seasonId: season.id,
          matchNumber,
          matchDate,
          matchType: spec.matchType,
          modality: inferModality(teamACount, teamBCount, spec.matchType),
          teamAScore,
          teamBScore,
          resultOutcome,
          countsForLeague: spec.countsForLeague,
          countsForStats: spec.matchType === "special_f11" ? spec.countsForLeague : true,
          votingStatus: "closed",
          externalSourceKey: `${season.year}-${spec.matchType}-${matchNumber ?? `r${r}`}`,
          notes,
          players,
        });
      }

      r = cursor;
    }
  }

  return matches;
}

function mergeRendimientosSheet(
  ws: ExcelJS.Worksheet,
  seasonId: string,
  matches: Match[],
  registry: PlayerRegistry
): void {
  // Find match number column mapping from row 3 ("Jugador | Total | Total | 1 | 2 | 3 ...")
  const colToMatchNumber = new Map<number, number>();
  const headerRow = ws.getRow(3);
  for (let c = 4; c <= ws.columnCount; c++) {
    const val = cellText(headerRow.getCell(c));
    if (isIntegerString(val)) {
      colToMatchNumber.set(c, Number(val));
    }
  }

  const seasonMatchesByNumber = new Map<number, Match>();
  const seasonMatchesByDate = new Map<string, Match>();
  for (const m of matches) {
    if (m.seasonId !== seasonId) continue;
    if (m.matchNumber !== null) {
      seasonMatchesByNumber.set(m.matchNumber, m);
    }
    if (m.matchDate && m.matchType !== "special_f11") {
      seasonMatchesByDate.set(m.matchDate, m);
    }
  }

  const maxHeaderCol = Math.min(ws.actualColumnCount || ws.columnCount, 200);
  let inRatingsSection = false;
  let lastGaPlayerName = "";
  const ratingsColToMatch = new Map<number, Match>();

  for (let r = 4; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const col1 = cellText(row.getCell(1));
    const col2 = cellText(row.getCell(2));

    // Detect "Calificaciones" banner even when placed in column D (unmerged header)
    if (!inRatingsSection) {
      let foundCalificaciones = false;
      for (let c = 1; c <= 6; c++) {
        if (cellText(row.getCell(c)).toLowerCase().includes("calificaciones")) {
          foundCalificaciones = true;
          break;
        }
      }
      if (foundCalificaciones) {
        inRatingsSection = true;
        continue;
      }
    }

    if (inRatingsSection) {
      if (!col1 || col1.toLowerCase() === "jugador") {
        // Parse ratings header rows (month names row + ISO dates or match numbers row,
        // where col1 may be "Jugador" when merged or empty when unmerged).
        // Skip empty trailing rows once the header map has been resolved.
        if (ratingsColToMatch.size === 0) {
          for (let c = 3; c <= maxHeaderCol; c++) {
            const v = cellText(row.getCell(c));
            if (!v) continue;
            if (isIntegerString(v)) {
              const match = seasonMatchesByNumber.get(Number(v));
              if (match) ratingsColToMatch.set(c, match);
            } else if (/^\d{4}-\d{2}-\d{2}$/.test(v)) {
              const byDate = seasonMatchesByDate.get(v);
              if (byDate) {
                ratingsColToMatch.set(c, byDate);
              } else {
                // Fallback to aligned G/A match number column when Excel has a 1-day date typo
                const fallbackNum = colToMatchNumber.get(c);
                const byNum =
                  fallbackNum !== undefined
                    ? seasonMatchesByNumber.get(fallbackNum)
                    : undefined;
                if (byNum) ratingsColToMatch.set(c, byNum);
              }
            }
          }
        }
        continue;
      }

      const reg = registry.getOrCreate(col1);
      if (!reg) continue;

      if (ratingsColToMatch.size > 0) {
        for (const [colIdx, match] of ratingsColToMatch.entries()) {
          const rating = cellNumber(row.getCell(colIdx));
          if (rating === null || rating < 0 || rating > 10) continue;
          const mp = match.players.find((p) => p.playerId === reg.playerId);
          if (mp) {
            mp.adminRating = rating;
          }
        }
      } else {
        for (const [colIdx, mNum] of colToMatchNumber.entries()) {
          const rating = cellNumber(row.getCell(colIdx));
          if (rating === null || rating < 0 || rating > 10) continue;
          const match = seasonMatchesByNumber.get(mNum);
          const mp = match?.players.find((p) => p.playerId === reg.playerId);
          if (mp) {
            mp.adminRating = rating;
          }
        }
      }
      continue;
    }

    // Goals & Assists section (handle unmerged "A" rows where col1 is empty)
    if (col2 !== "G" && col2 !== "A") continue;
    if (col1) lastGaPlayerName = col1;
    const playerName = col1 || lastGaPlayerName;
    if (!playerName) continue;
    const reg = registry.getOrCreate(playerName);
    if (!reg) continue;

    for (const [colIdx, mNum] of colToMatchNumber.entries()) {
      const value = cellNumber(row.getCell(colIdx));
      if (value === null) continue;
      const match = seasonMatchesByNumber.get(mNum);
      const mp = match?.players.find((p) => p.playerId === reg.playerId);
      if (!mp) continue;

      if (col2 === "G") mp.goals = Math.max(0, Math.round(value));
      if (col2 === "A") mp.assists = Math.max(0, Math.round(value));
    }
  }
}

const MONTH_NAME_TO_NUMBER: Record<string, number> = {
  enero: 1,
  febrero: 2,
  marzo: 3,
  abril: 4,
  mayo: 5,
  junio: 6,
  julio: 7,
  agosto: 8,
  septiembre: 9,
  octubre: 10,
  noviembre: 11,
  diciembre: 12,
};

function parsePozoSheet(
  ws: ExcelJS.Worksheet,
  season: Season,
  registry: PlayerRegistry,
  fundMonths: FundMonth[],
  fundPayments: FundPayment[],
  fundTransactions: FundTransaction[]
): void {
  // Find player header row (row 1 or row 2)
  let headerRowIdx = 1;
  if (cellText(ws.getRow(1).getCell(1)).toLowerCase().includes("pozo")) {
    headerRowIdx = 2;
  }

  const playerCols = new Map<number, string>();
  let expenseAmountCol = -1;
  let expenseDescCol = -1;
  let yieldCol = -1;

  const hRow = ws.getRow(headerRowIdx);
  for (let c = 2; c <= ws.columnCount; c++) {
    const raw = cellText(hRow.getCell(c));
    if (!raw) continue;
    const lowerRaw = raw.toLowerCase();

    // Detect summary/financial columns explicitly so they are never treated as players
    if (/^gastos?$/i.test(lowerRaw)) {
      if (expenseAmountCol === -1) expenseAmountCol = c;
      else if (expenseDescCol === -1) expenseDescCol = c;
      continue;
    }
    if (/^rendimientos?$/i.test(lowerRaw)) {
      if (yieldCol === -1) yieldCol = c;
      continue;
    }
    if (/^(total|totales|subtotal|subtotales|saldo|premios?)$/i.test(lowerRaw)) {
      continue;
    }

    const reg = registry.getOrCreate(raw);
    if (reg) playerCols.set(c, reg.playerId);
  }

  const defaultFee = season.year === 2025 ? 2000 : 3000;

  for (let r = headerRowIdx + 1; r <= Math.min(35, ws.rowCount); r++) {
    const row = ws.getRow(r);
    const label = cellText(row.getCell(1));
    if (!label) continue;
    const lower = label.toLowerCase();

    if (MONTH_NAME_TO_NUMBER[lower]) {
      const monthNumber = MONTH_NAME_TO_NUMBER[lower];
      const fmId = `fm-${season.year}-${monthNumber}`;
      fundMonths.push({
        id: fmId,
        seasonId: season.id,
        monthNumber,
        monthLabel: label,
        feeAmount: defaultFee,
      });

      for (const [colIdx, playerId] of playerCols.entries()) {
        const val = cellText(row.getCell(colIdx)).toLowerCase();
        const paid = val.includes("pag");
        fundPayments.push({
          id: `fp-${fmId}-${playerId}`,
          fundMonthId: fmId,
          playerId,
          paid,
        });
      }

      // Column-based expenses (e.g. Pozo y premios 26: C16=amount, C17=description)
      if (expenseAmountCol !== -1) {
        const expAmount = cellNumber(row.getCell(expenseAmountCol));
        if (expAmount !== null && expAmount > 0) {
          const expDesc =
            expenseDescCol !== -1 ? cellText(row.getCell(expenseDescCol)) : "";
          fundTransactions.push({
            id: `ftx-${season.year}-expense-r${r}`,
            seasonId: season.id,
            txType: "expense",
            amount: expAmount,
            description: expDesc || `Gasto ${label} ${season.year}`,
            txDate: `${season.year}-${String(monthNumber).padStart(2, "0")}-15`,
          });
        }
      }
    } else if (lower.includes("rendimiento")) {
      // Row-based yield (e.g. Pozo 25)
      for (let c = 2; c <= ws.columnCount; c++) {
        const n = cellNumber(row.getCell(c));
        if (n !== null && n > 0) {
          fundTransactions.push({
            id: `ftx-${season.year}-yield-${r}`,
            seasonId: season.id,
            txType: "yield",
            amount: n,
            description: `Rendimientos ${season.year}`,
            txDate: `${season.year}-12-01`,
          });
          break;
        }
      }
    } else if (lower.includes("premio") || lower.includes("gasto")) {
      // Row-based prize/expense (e.g. Pozo 25)
      for (let c = 2; c <= ws.columnCount; c++) {
        const n = cellNumber(row.getCell(c));
        if (n !== null && n > 0) {
          fundTransactions.push({
            id: `ftx-${season.year}-expense-${r}`,
            seasonId: season.id,
            txType: "expense",
            amount: n,
            description: `${label} ${season.year}`,
            txDate: `${season.year}-12-15`,
          });
          break;
        }
      }
    }
  }

  // Column-based yield (e.g. Pozo y premios 26: C18 merged across rows)
  if (yieldCol !== -1) {
    for (let r = headerRowIdx + 1; r <= Math.min(35, ws.rowCount); r++) {
      const n = cellNumber(ws.getRow(r).getCell(yieldCol));
      if (n !== null && n > 0) {
        fundTransactions.push({
          id: `ftx-${season.year}-yield-col`,
          seasonId: season.id,
          txType: "yield",
          amount: n,
          description: `Rendimientos ${season.year}`,
          txDate: `${season.year}-12-01`,
        });
        break;
      }
    }
  }
}

interface CupBracketSlotSpec {
  idSuffix: string;
  round: CupRound;
  slotOrder: number;
  row: number;
  colA: number;
  colB: number;
  scoreRow: number;
  scoreColA: number;
  scoreColB: number;
  roundKeyword: string;
}

const CUP_BRACKET_SLOTS: CupBracketSlotSpec[] = [
  {
    idSuffix: "prelim-1",
    round: "preliminary",
    slotOrder: 1,
    row: 4,
    colA: 19,
    colB: 22,
    scoreRow: 6,
    scoreColA: 19,
    scoreColB: 22,
    roundKeyword: "previa",
  },
  {
    idSuffix: "qf-1",
    round: "quarterfinal",
    slotOrder: 1,
    row: 4,
    colA: 14,
    colB: 17,
    scoreRow: 6,
    scoreColA: 14,
    scoreColB: 17,
    roundKeyword: "cuarto",
  },
  {
    idSuffix: "qf-2",
    round: "quarterfinal",
    slotOrder: 2,
    row: 12,
    colA: 14,
    colB: 17,
    scoreRow: 14,
    scoreColA: 14,
    scoreColB: 17,
    roundKeyword: "cuarto",
  },
  {
    idSuffix: "qf-3",
    round: "quarterfinal",
    slotOrder: 3,
    row: 4,
    colA: 24,
    colB: 27,
    scoreRow: 6,
    scoreColA: 24,
    scoreColB: 27,
    roundKeyword: "cuarto",
  },
  {
    idSuffix: "qf-4",
    round: "quarterfinal",
    slotOrder: 4,
    row: 12,
    colA: 24,
    colB: 27,
    scoreRow: 14,
    scoreColA: 24,
    scoreColB: 27,
    roundKeyword: "cuarto",
  },
  {
    idSuffix: "sf-1",
    round: "semifinal",
    slotOrder: 1,
    row: 8,
    colA: 14,
    colB: 17,
    scoreRow: 10,
    scoreColA: 14,
    scoreColB: 17,
    roundKeyword: "semi",
  },
  {
    idSuffix: "sf-2",
    round: "semifinal",
    slotOrder: 2,
    row: 8,
    colA: 24,
    colB: 27,
    scoreRow: 10,
    scoreColA: 24,
    scoreColB: 27,
    roundKeyword: "semi",
  },
  {
    idSuffix: "final-1",
    round: "final",
    slotOrder: 1,
    row: 8,
    colA: 19,
    colB: 22,
    scoreRow: 10,
    scoreColA: 19,
    scoreColB: 22,
    roundKeyword: "final",
  },
];

function resolveBracketPlayer(raw: string, registry: PlayerRegistry): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^(g\d+(?:\/g\d+)?|ganador|vs|por definir|tbd)$/i.test(trimmed)) {
    return null;
  }
  return registry.getOrCreate(trimmed)?.playerId ?? null;
}

function parseCupBracketSheet(
  ws: ExcelJS.Worksheet,
  edition: CupEdition,
  seasonMatches: Match[],
  registry: PlayerRegistry
): CupTie[] {
  const cupMatches = seasonMatches
    .filter((m) => m.matchType === "cup")
    .sort((a, b) => (a.matchNumber ?? 0) - (b.matchNumber ?? 0));

  const ties: CupTie[] = [];

  for (const slot of CUP_BRACKET_SLOTS) {
    const rawA = cellText(ws.getRow(slot.row).getCell(slot.colA));
    const rawB = cellText(ws.getRow(slot.row).getCell(slot.colB));
    const playerAId = resolveBracketPlayer(rawA, registry);
    const playerBId = resolveBracketPlayer(rawB, registry);

    // Skip preliminary slot when a season had no preliminary round (e.g. Copa 25)
    if (slot.round === "preliminary" && !playerAId && !playerBId) {
      continue;
    }

    const scoreA = cellText(ws.getRow(slot.scoreRow).getCell(slot.scoreColA));
    const scoreB = cellText(ws.getRow(slot.scoreRow).getCell(slot.scoreColB));

    let overrideScoreA: number | null = null;
    let overrideScoreB: number | null = null;
    let winnerPlayerId: string | null = null;
    let notes: string | null = null;

    if (isIntegerString(scoreA) && isIntegerString(scoreB)) {
      const nA = Number(scoreA);
      const nB = Number(scoreB);
      if (nA > 0 || nB > 0) {
        overrideScoreA = nA;
        overrideScoreB = nB;
        if (nA > nB) winnerPlayerId = playerAId;
        else if (nB > nA) winnerPlayerId = playerBId;
      }
    } else if (/^\+\d+$/.test(scoreA) && !/^\+\d+$/.test(scoreB)) {
      winnerPlayerId = playerAId;
      notes = `Diferencia ${scoreA}`;
    } else if (/^\+\d+$/.test(scoreB) && !/^\+\d+$/.test(scoreA)) {
      winnerPlayerId = playerBId;
      notes = `Diferencia ${scoreB}`;
    }

    // Link leg1 and leg2 matches by matching cup captains + round keyword
    let leg1MatchId: string | null = null;
    let leg2MatchId: string | null = null;
    if (playerAId && playerBId) {
      const pairMatches = cupMatches.filter((m) => {
        const noteLower = (m.notes ?? "").toLowerCase();
        if (!noteLower.includes(slot.roundKeyword)) return false;
        const caps = m.players.filter((p) => p.isCupCaptain).map((p) => p.playerId);
        return caps.includes(playerAId) && caps.includes(playerBId);
      });
      leg1MatchId = pairMatches[0]?.id ?? null;
      leg2MatchId = pairMatches[1]?.id ?? null;
    }

    ties.push({
      id: `${edition.id}-${slot.idSuffix}`,
      cupEditionId: edition.id,
      round: slot.round,
      slotOrder: slot.slotOrder,
      playerAId,
      playerBId,
      seedA: null,
      seedB: null,
      leg1MatchId,
      leg2MatchId,
      overrideScoreA,
      overrideScoreB,
      winnerPlayerId,
      notes,
    });
  }

  return ties;
}

export async function parseLolonmebolWorkbook(
  workbook: ExcelJS.Workbook
): Promise<TournamentDataset> {
  const registry = new PlayerRegistry();
  const seasons: Season[] = [];
  const matches: Match[] = [];
  const calendarEvents: CalendarEvent[] = [];
  const fundMonths: FundMonth[] = [];
  const fundPayments: FundPayment[] = [];
  const fundTransactions: FundTransaction[] = [];

  // Detect seasons from `Fechas XX` sheets
  const fechasSheets = workbook.worksheets
    .map((ws) => {
      const m = ws.name.match(/^Fechas\s+(\d{2})$/i);
      return m ? { ws, year: 2000 + Number(m[1]), shortYear: m[1] } : null;
    })
    .filter((x): x is { ws: ExcelJS.Worksheet; year: number; shortYear: string } => x !== null)
    .sort((a, b) => a.year - b.year);

  const latestYear =
    fechasSheets.length > 0
      ? fechasSheets[fechasSheets.length - 1].year
      : new Date().getFullYear();

  for (const { ws, year, shortYear } of fechasSheets) {
    const season: Season = {
      id: `season-${year}`,
      year,
      name: `Temporada ${year}`,
      status: year === latestYear ? "active" : "finished",
      cupCutoffDate: `${year}-07-01`,
    };
    seasons.push(season);

    const parsedMatches = parseFechasSheet(ws, season, registry, calendarEvents);
    matches.push(...parsedMatches);

    // Merge Rendimientos XX if present
    const rendSheet = workbook.getWorksheet(`Rendimientos ${shortYear}`);
    if (rendSheet) {
      mergeRendimientosSheet(rendSheet, season.id, matches, registry);
    }

    // Parse Pozo sheet if present
    const pozoSheet =
      workbook.getWorksheet(`Pozo y premios ${shortYear}`) ??
      workbook.getWorksheet(`Pozo ${shortYear}`);
    if (pozoSheet) {
      parsePozoSheet(
        pozoSheet,
        season,
        registry,
        fundMonths,
        fundPayments,
        fundTransactions
      );
    }
  }

  // Official validated titles from Reglamento Oficial §3.4
  const titles: PlayerTitle[] = [];
  const s2025 = seasons.find((s) => s.year === 2025);
  const s2026 = seasons.find((s) => s.year === 2026);

  if (registry.players.has("b-aguzzi") && s2025) {
    titles.push(
      {
        id: `title-${s2025.year}-cup-aguzzi`,
        playerId: "b-aguzzi",
        seasonId: s2025.id,
        titleType: "cup",
        awardedAt: `${s2025.year}-11-30`,
      },
      {
        id: `title-${s2025.year}-lolonmebol-aguzzi`,
        playerId: "b-aguzzi",
        seasonId: s2025.id,
        titleType: "lolonmebol",
        awardedAt: `${s2025.year}-12-22`,
      }
    );
  }
  if (registry.players.has("b-aguzzi") && s2026) {
    titles.push({
      id: `title-${s2026.year}-league-aguzzi`,
      playerId: "b-aguzzi",
      seasonId: s2026.id,
      titleType: "league",
      awardedAt: `${s2026.year}-12-01`,
    });
  }
  if (registry.players.has("pipo") && s2025) {
    titles.push({
      id: `title-${s2025.year}-league-pipo`,
      playerId: "pipo",
      seasonId: s2025.id,
      titleType: "league",
      awardedAt: `${s2025.year}-12-10`,
    });
  }

  // Generate calendar events from matches as well
  for (const m of matches) {
    calendarEvents.push({
      id: `cal-match-${m.id}`,
      seasonId: m.seasonId,
      title:
        m.matchType === "cup"
          ? `Copa — Fecha ${m.matchNumber ?? ""}`.trim()
          : m.matchType === "lolonmebol"
            ? "Final LOLONMEBOL"
            : m.matchType === "special_f11"
              ? m.notes || "Fecha Especial F11"
              : `Liga — Fecha ${m.matchNumber ?? ""}`.trim(),
      description: m.notes ?? undefined,
      eventDate: m.matchDate,
      eventType:
        m.matchType === "league_tiebreaker" ? "league" : m.matchType,
      matchId: m.id,
    });
  }

  const announcements: Announcement[] = [
    {
      id: "ann-welcome",
      title: "Bienvenidos a LolonmeApp Oficial",
      body: "Ya están cargadas las temporadas 2025 y 2026 directamente desde LOLONMEBOL.xlsx. Consultá tablas, Copa, química y consistencia desde el celular.",
      isPinned: true,
      createdAt: new Date().toISOString(),
    },
  ];

  // Build Cup Editions and parse real Cup brackets from `Liga XX y Copa XX` when present
  const cupEditions: CupEdition[] = [];
  const cupTies: CupTie[] = [];
  for (const { year, shortYear } of fechasSheets) {
    const seasonId = `season-${year}`;
    const edition: CupEdition = {
      id: `cup-${year}`,
      seasonId,
      name: `Copa LOLONMEBOL ${year}`,
      cutoffSnapshotPlayerIds: [],
    };
    cupEditions.push(edition);

    const ligaCopaSheet = workbook.getWorksheet(`Liga ${shortYear} y Copa ${shortYear}`);
    if (ligaCopaSheet) {
      const seasonMatches = matches.filter((m) => m.seasonId === seasonId);
      const parsedTies = parseCupBracketSheet(
        ligaCopaSheet,
        edition,
        seasonMatches,
        registry
      );
      cupTies.push(...parsedTies);
    }
  }

  return {
    seasons,
    players: Array.from(registry.players.values()).sort((a, b) =>
      a.displayName.localeCompare(b.displayName, "es")
    ),
    aliases: Array.from(registry.aliases.values()),
    titles,
    matches: matches.sort((a, b) => b.matchDate.localeCompare(a.matchDate)),
    calendarEvents: calendarEvents.sort((a, b) =>
      b.eventDate.localeCompare(a.eventDate)
    ),
    announcements,
    cupEditions,
    cupTies,
    fundMonths,
    fundPayments,
    fundTransactions,
  };
}

export async function parseLolonmebolWorkbookFile(
  filePath: string
): Promise<TournamentDataset> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(filePath);
  return parseLolonmebolWorkbook(wb);
}

export async function parseLolonmebolWorkbookBuffer(
  buffer: ArrayBuffer | Uint8Array
): Promise<TournamentDataset> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer as ArrayBuffer);
  return parseLolonmebolWorkbook(wb);
}
