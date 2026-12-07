"use client";

import { Fragment, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Crown,
  Star,
} from "lucide-react";
import type { StandingsResult, StandingsRow } from "@/lib/engine";
import { cn } from "@/lib/utils";

type SortKey = "rank" | "points" | "pj" | "winRate" | "mvps" | "ga" | "avgRating";
type MobileView = "posiciones" | "rendimiento";

interface StandingsTableProps {
  result: StandingsResult;
  mode: "annual" | "historical";
  seasonYear?: number;
  initialLimit?: number;
  hasCupStarted?: boolean;
  viewerPlayerId?: string | null;
}

function getSortValue(row: StandingsRow, key: SortKey): number {
  switch (key) {
    case "rank":
      return row.position;
    case "points":
      return row.points;
    case "pj":
      return row.pj;
    case "winRate":
      return row.winRate;
    case "mvps":
      return row.mvps;
    case "ga":
      return row.goals + row.assists;
    case "avgRating":
      return row.avgRating ?? -1;
  }
}

export function StandingsTable({
  result,
  mode,
  seasonYear,
  initialLimit = mode === "historical" ? 15 : undefined,
  hasCupStarted = false,
  viewerPlayerId = null,
}: StandingsTableProps) {
  const [expanded, setExpanded] = useState(false);
  const [mobileView, setMobileView] = useState<MobileView>("posiciones");
  const [sortKey, setSortKey] = useState<SortKey>("rank");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  const isDefaultOrder = sortKey === "rank" && sortDir === "asc";

  const sortedRows = useMemo(() => {
    if (isDefaultOrder) return result.rows;
    const copy = [...result.rows];
    copy.sort((a, b) => {
      const av = getSortValue(a, sortKey);
      const bv = getSortValue(b, sortKey);
      if (av !== bv) {
        return sortDir === "asc" ? av - bv : bv - av;
      }
      return a.position - b.position;
    });
    return copy;
  }, [result.rows, sortKey, sortDir, isDefaultOrder]);

  if (result.rows.length === 0) {
    return (
      <div className="border-y-2 border-editorial-rule bg-surface p-6 text-center text-sm text-ink-muted">
        No hay partidos computados para esta tabla todavía.
      </div>
    );
  }

  const handleSort = (key: SortKey) => {
    if (key === "rank") {
      setSortKey("rank");
      setSortDir("asc");
      return;
    }
    if (sortKey === key) {
      if (sortDir === "desc") {
        setSortDir("asc");
      } else {
        setSortKey("rank");
        setSortDir("asc");
      }
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return null;
    return sortDir === "asc" ? (
      <ArrowUp className="inline h-3 w-3 shrink-0" aria-hidden="true" />
    ) : (
      <ArrowDown className="inline h-3 w-3 shrink-0" aria-hidden="true" />
    );
  };

  const hasLimit =
    typeof initialLimit === "number" && sortedRows.length > initialLimit;
  const visibleRows =
    hasLimit && !expanded ? sortedRows.slice(0, initialLimit) : sortedRows;

  const colCount = mode === "annual" ? 9 : 7;
  const captionText =
    mode === "annual"
      ? `Tabla anual${seasonYear ? ` ${seasonYear}` : ""} de posiciones`
      : "Tabla histórica de posiciones";

  const showPosMobile = mobileView === "posiciones";
  const showRendMobile = mobileView === "rendimiento";

  return (
    <div className="space-y-3">
      {mode === "annual" && result.needsTitleTiebreaker && (
        <div
          role="status"
          className="flex items-start gap-2.5 border-y border-crimson-600/40 bg-crimson-50 px-4 py-3 text-sm text-ink"
        >
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0 text-crimson-600"
            aria-hidden="true"
          />
          <div>
            <p className="font-bold text-crimson-700">
              Empate en el 1.° puesto por puntos
            </p>
            <p className="mt-0.5 text-ink-muted">
              Según el reglamento oficial, al cierre de temporada corresponde disputar un{" "}
              <strong className="text-ink">Partido Desempate de Liga</strong> entre el 1.° y el 2.° puesto.
            </p>
          </div>
        </div>
      )}

      {/* Mobile 1-tap column mode switcher — zero horizontal scroll */}
      <div
        role="group"
        aria-label="Columnas visibles en móvil"
        className="grid grid-cols-2 border border-editorial-rule bg-surface sm:hidden"
      >
        <button
          type="button"
          onClick={() => setMobileView("posiciones")}
          aria-pressed={showPosMobile}
          className={cn(
            "min-h-10 px-3 text-xs font-bold uppercase tracking-wider transition-colors",
            showPosMobile
              ? "bg-pitch-800 text-white"
              : "bg-surface text-ink-muted hover:text-ink"
          )}
        >
          Posiciones
        </button>
        <button
          type="button"
          onClick={() => setMobileView("rendimiento")}
          aria-pressed={showRendMobile}
          className={cn(
            "min-h-10 border-l border-editorial-rule px-3 text-xs font-bold uppercase tracking-wider transition-colors",
            showRendMobile
              ? "bg-pitch-800 text-white"
              : "bg-surface text-ink-muted hover:text-ink"
          )}
        >
          Rendimiento
        </button>
      </div>

      {/* Editorial Unboxed Ledger Table */}
      <div className="border-y-2 border-editorial-rule bg-surface">
        <table className="w-full border-collapse text-left text-sm">
          <caption className="sr-only">{captionText}</caption>
          <thead className="sticky top-15 z-20">
            <tr className="border-b border-rule bg-surface-subtle text-[11px] font-bold uppercase tracking-wider text-ink-muted">
              <th
                scope="col"
                className="w-10 py-2.5 pl-2.5 pr-1 text-center sm:w-12 sm:pl-3"
              >
                <button
                  type="button"
                  onClick={() => handleSort("rank")}
                  className="inline-flex items-center justify-center gap-0.5 uppercase hover:text-ink"
                  title="Ordenar por posición oficial"
                >
                  <span>#</span>
                  {renderSortIcon("rank")}
                </button>
              </th>
              <th scope="col" className="py-2.5 px-2 text-left sm:px-2.5">
                Jugador
              </th>
              <th
                scope="col"
                className="bg-pts-col py-2.5 px-2 text-right font-extrabold text-ink sm:px-3"
              >
                <button
                  type="button"
                  onClick={() => handleSort("points")}
                  className="inline-flex items-center justify-end gap-0.5 uppercase hover:text-pitch-800"
                >
                  <abbr title="Puntos" className="no-underline">
                    Pts
                  </abbr>
                  {renderSortIcon("points")}
                </button>
              </th>
              <th
                scope="col"
                className={cn(
                  "py-2.5 px-1.5 text-right sm:px-2.5",
                  showPosMobile ? "table-cell" : "hidden sm:table-cell"
                )}
              >
                <button
                  type="button"
                  onClick={() => handleSort("pj")}
                  className="inline-flex items-center justify-end gap-0.5 uppercase hover:text-ink"
                >
                  <abbr title="Partidos Jugados" className="no-underline">
                    PJ
                  </abbr>
                  {renderSortIcon("pj")}
                </button>
              </th>
              <th
                scope="col"
                className={cn(
                  "py-2.5 px-1.5 text-right sm:px-2.5",
                  showPosMobile ? "table-cell" : "hidden sm:table-cell"
                )}
              >
                <abbr
                  title="Ganados - Empatados - Perdidos"
                  className="no-underline"
                >
                  G-E-P
                </abbr>
              </th>
              <th
                scope="col"
                className={cn(
                  "py-2.5 pl-1.5 pr-2.5 text-right sm:px-2.5",
                  mode === "annual"
                    ? showPosMobile
                      ? "table-cell"
                      : "hidden sm:table-cell"
                    : showRendMobile
                      ? "table-cell"
                      : "hidden sm:table-cell"
                )}
              >
                <button
                  type="button"
                  onClick={() => handleSort("winRate")}
                  className="inline-flex items-center justify-end gap-0.5 uppercase hover:text-ink"
                >
                  <abbr title="Porcentaje de victorias" className="no-underline">
                    PG%
                  </abbr>
                  {renderSortIcon("winRate")}
                </button>
              </th>
              <th
                scope="col"
                className={cn(
                  "py-2.5 px-1.5 text-right sm:border-l sm:border-rule sm:px-2.5",
                  showRendMobile ? "table-cell" : "hidden sm:table-cell",
                  mode === "historical" && "pr-2.5 sm:pr-3"
                )}
              >
                <button
                  type="button"
                  onClick={() => handleSort("mvps")}
                  className="inline-flex items-center justify-end gap-0.5 uppercase hover:text-ink"
                >
                  <abbr title="Jugador del partido (MVP)" className="no-underline">
                    MVPs
                  </abbr>
                  {renderSortIcon("mvps")}
                </button>
              </th>
              {mode === "annual" && (
                <>
                  <th
                    scope="col"
                    className={cn(
                      "py-2.5 px-1.5 text-right sm:px-2.5",
                      showRendMobile ? "table-cell" : "hidden sm:table-cell"
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => handleSort("ga")}
                      className="inline-flex items-center justify-end gap-0.5 uppercase hover:text-ink"
                    >
                      <abbr title="Goles / Asistencias" className="no-underline">
                        G/A
                      </abbr>
                      {renderSortIcon("ga")}
                    </button>
                  </th>
                  <th
                    scope="col"
                    className={cn(
                      "py-2.5 pl-1.5 pr-2.5 text-right sm:pl-2.5 sm:pr-3",
                      showRendMobile ? "table-cell" : "hidden sm:table-cell"
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => handleSort("avgRating")}
                      className="inline-flex items-center justify-end gap-0.5 uppercase hover:text-ink"
                    >
                      <abbr title="Promedio de puntaje" className="no-underline">
                        Prom
                      </abbr>
                      {renderSortIcon("avgRating")}
                    </button>
                  </th>
                </>
              )}
            </tr>
          </thead>

          <tbody className="divide-y divide-rule/80">
            {visibleRows.map((row, idx) => {
              const isLeader = row.position === 1;
              const isMe =
                viewerPlayerId !== null && row.playerId === viewerPlayerId;
              const showCupZones = mode === "annual" && !hasCupStarted;
              const isDirectCup =
                showCupZones && row.position >= 2 && row.position <= 7;
              const isPrelimCup =
                showCupZones && row.position >= 8 && row.position <= 9;

              const rowBg = isMe
                ? "bg-pitch-50"
                : isLeader
                  ? "bg-gold-50/60"
                  : "bg-surface";
              const ptsBg = isMe
                ? "bg-pitch-50"
                : isLeader
                  ? "bg-gold-50/80"
                  : "bg-pts-col";

              const hasMoreBelow = idx < visibleRows.length - 1;
              const showTop7Cut =
                isDefaultOrder &&
                showCupZones &&
                row.position === 7 &&
                hasMoreBelow;
              const showPrelimCut =
                isDefaultOrder &&
                showCupZones &&
                row.position === 9 &&
                hasMoreBelow;

              const zoneBarClass = isLeader
                ? "bg-gold-500"
                : isDirectCup
                  ? "bg-pitch-800"
                  : isPrelimCup
                    ? "bg-leather-600"
                    : null;

              const rankTextClass = isLeader
                ? "text-gold-700"
                : isDirectCup
                  ? "text-pitch-800"
                  : isPrelimCup
                    ? "text-leather-700"
                    : "text-ink-muted";

              return (
                <Fragment key={row.playerId}>
                  <tr
                    className={cn(
                      "transition-colors hover:bg-surface-subtle/70",
                      rowBg
                    )}
                  >
                    <td
                      className={cn(
                        "font-display relative py-1 pl-2.5 pr-1 text-center text-base font-extrabold sm:pl-3",
                        rankTextClass
                      )}
                    >
                      {zoneBarClass && (
                        <span
                          aria-hidden="true"
                          className={cn(
                            "absolute inset-y-0 left-0 w-1",
                            zoneBarClass
                          )}
                        />
                      )}
                      {row.position}
                    </td>

                    <td className="py-1 px-2 font-semibold text-ink sm:px-2.5">
                      <Link
                        href={
                          mode === "annual" && typeof seasonYear === "number"
                            ? `/stats?tab=player&player=${encodeURIComponent(row.playerId)}&season=${seasonYear}`
                            : `/stats?tab=player&player=${encodeURIComponent(row.playerId)}`
                        }
                        title={`Ver estadísticas de ${row.displayName}`}
                        className="inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap transition-colors hover:text-pitch-800 hover:underline"
                      >
                        {isLeader && row.points > 0 && (
                          <Crown
                            className="h-3.5 w-3.5 shrink-0 text-gold-600"
                            aria-hidden="true"
                          />
                        )}
                        <span className="max-w-[7.5rem] truncate sm:max-w-none">
                          {row.displayName}
                        </span>
                        {row.stars > 0 && (
                          <span
                            className="inline-flex items-center gap-0.5 text-gold-600"
                            title={`${row.stars} título${row.stars > 1 ? "s" : ""} oficial${row.stars > 1 ? "es" : ""}`}
                            aria-label={`${row.stars} título${row.stars > 1 ? "s" : ""}`}
                          >
                            {Array.from({ length: row.stars }).map((_, i) => (
                              <Star
                                key={i}
                                className="h-3 w-3 fill-gold-500 text-gold-600"
                                aria-hidden="true"
                              />
                            ))}
                          </span>
                        )}
                        {isMe && (
                          <span className="rounded-sm bg-pitch-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-pitch-800">
                            Vos
                          </span>
                        )}
                      </Link>
                    </td>

                    <td
                      className={cn(
                        "font-display py-1 px-2 text-right text-lg font-extrabold text-ink sm:px-3",
                        ptsBg
                      )}
                    >
                      {row.points}
                    </td>

                    <td
                      className={cn(
                        "py-1 px-1.5 text-right text-sm font-medium text-ink sm:px-2.5",
                        showPosMobile ? "table-cell" : "hidden sm:table-cell"
                      )}
                    >
                      {row.pj}
                    </td>

                    <td
                      className={cn(
                        "py-1 px-1.5 text-right text-sm font-normal text-ink-muted sm:px-2.5",
                        showPosMobile ? "table-cell" : "hidden sm:table-cell"
                      )}
                    >
                      {row.pg}-{row.pe}-{row.pp}
                    </td>

                    <td
                      className={cn(
                        "py-1 pl-1.5 pr-2.5 text-right text-sm font-medium text-ink sm:px-2.5",
                        mode === "annual"
                          ? showPosMobile
                            ? "table-cell"
                            : "hidden sm:table-cell"
                          : showRendMobile
                            ? "table-cell"
                            : "hidden sm:table-cell"
                      )}
                    >
                      {row.winRate.toFixed(0)}%
                    </td>

                    <td
                      className={cn(
                        "py-1 px-1.5 text-right text-sm sm:border-l sm:border-rule sm:px-2.5",
                        showRendMobile ? "table-cell" : "hidden sm:table-cell",
                        mode === "historical" && "pr-2.5 sm:pr-3"
                      )}
                    >
                      {row.mvps > 0 ? (
                        <span className="inline-flex items-center justify-end gap-1 font-bold text-ink">
                          <Star
                            className="h-3 w-3 fill-gold-500 text-gold-600"
                            aria-hidden="true"
                          />
                          {row.mvps}
                        </span>
                      ) : (
                        <span className="text-rule-strong">—</span>
                      )}
                    </td>

                    {mode === "annual" && (
                      <>
                        <td
                          className={cn(
                            "py-1 px-1.5 text-right text-sm font-medium text-ink sm:px-2.5",
                            showRendMobile ? "table-cell" : "hidden sm:table-cell"
                          )}
                        >
                          {row.goals}/{row.assists}
                        </td>
                        <td
                          className={cn(
                            "py-1 pl-1.5 pr-2.5 text-right text-sm font-semibold text-ink sm:pl-2.5 sm:pr-3",
                            showRendMobile ? "table-cell" : "hidden sm:table-cell"
                          )}
                        >
                          {row.avgRating !== null ? row.avgRating.toFixed(2) : "—"}
                        </td>
                      </>
                    )}
                  </tr>

                  {(showTop7Cut || showPrelimCut) && (
                    <tr>
                      <td
                        colSpan={colCount}
                        className={cn(
                          "border-y border-dashed px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider",
                          showTop7Cut
                            ? "border-pitch-800/45 bg-pitch-50 text-pitch-800"
                            : "border-leather-600/45 bg-leather-50 text-leather-700"
                        )}
                      >
                        {showTop7Cut
                          ? "Corte directo a Copa · Top 7"
                          : "Corte Fase Previa · #8–#9"}
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {hasLimit && (
        <div className="flex items-center justify-between border-b border-rule bg-surface px-3.5 py-2.5">
          <span className="text-xs font-medium text-ink-muted">
            Mostrando {visibleRows.length} de {sortedRows.length} jugadores registrados
          </span>
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-sm border border-pitch-800 bg-pitch-50 px-3 text-xs font-bold text-pitch-800 transition-colors hover:bg-pitch-100"
          >
            {expanded ? (
              <>
                Mostrar top {initialLimit}
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              </>
            ) : (
              <>
                Ver tabla completa ({sortedRows.length})
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              </>
            )}
          </button>
        </div>
      )}

      {mode === "annual" && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-xs text-ink-muted">
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-1 w-3 bg-gold-500" aria-hidden="true" />
            1.° Puesto: Juega la LOLONMEBOL
          </span>
          {!hasCupStarted && (
            <>
              <span className="inline-flex items-center gap-2">
                <span className="inline-block h-1 w-3 bg-pitch-800" aria-hidden="true" />
                Top 7: Clasificación directa a Copa
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="inline-block h-1 w-3 bg-leather-600" aria-hidden="true" />
                8.°–9.°: Fase Previa / Liberación de cupos
              </span>
            </>
          )}
        </div>
      )}
    </div>
  );
}
