import Link from "next/link";
import { ArrowRight, CalendarDays } from "lucide-react";
import { CalendarInteractiveView } from "@/components/calendar/CalendarInteractiveView";
import { AnnouncementsCarousel } from "@/components/tournament/AnnouncementsCarousel";
import { HomeCompetitionTabs } from "@/components/tournament/HomeCompetitionTabs";
import { formatDateEs } from "@/lib/utils";
import { getViewerSession } from "@/server/auth";
import { getHomeViewModel } from "@/server/queries";

interface HomePageProps {
  searchParams: Promise<{ season?: string; view?: string }>;
}

function parseSeasonYearParam(raw: string | undefined): number | undefined {
  if (!raw) return undefined;
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed >= 2000 && parsed <= 2100
    ? parsed
    : undefined;
}

function parseViewParam(
  raw: string | undefined
): "annual" | "historical" | "cup" {
  if (raw === "historical" || raw === "cup") return raw;
  return "annual";
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const params = await searchParams;
  const seasonYear = parseSeasonYearParam(params.season);
  const initialView = parseViewParam(params.view);

  const [viewModel, session] = await Promise.all([
    getHomeViewModel(seasonYear),
    getViewerSession(),
  ]);

  const {
    seasons,
    activeSeason,
    annualStandings,
    historicalStandings,
    cupEditionName,
    cupTies,
    seasonMatchesCount,
    announcements,
    latestEvent,
    calendar,
  } = viewModel;

  const leader = annualStandings.rows[0];

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Compact Editorial Season Header — Standings rise immediately above the fold */}
      <section className="flex flex-col gap-2.5 border-b-2 border-editorial-rule pb-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-extrabold uppercase tracking-wide text-ink sm:text-4xl">
            {activeSeason?.name ?? "Temporada"} · LOLONMEAPP
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm text-ink-muted">
            <span>
              Líder:{" "}
              <strong className="font-bold text-ink">
                {leader?.displayName ?? "—"}
              </strong>{" "}
              <span className="font-display text-base font-bold text-pitch-800">
                ({leader?.points ?? 0} pts)
              </span>
            </span>
            <span className="text-rule-strong" aria-hidden="true">
              ·
            </span>
            <span>
              <strong className="font-display text-base font-bold text-ink">
                {seasonMatchesCount}
              </strong>{" "}
              fechas ·{" "}
              <strong className="font-display text-base font-bold text-ink">
                {annualStandings.rows.length}
              </strong>{" "}
              jugadores
            </span>
          </div>
        </div>

        {latestEvent && (
          <Link
            href="/calendario"
            className="group flex min-h-11 shrink-0 items-center justify-between gap-3 border border-rule bg-surface px-3.5 py-2 text-left transition-colors hover:border-pitch-800 sm:max-w-xs"
          >
            <div className="min-w-0">
              <span className="flex items-center gap-1.5 text-xs font-bold text-leather-700">
                <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {formatDateEs(latestEvent.eventDate)}
              </span>
              <span className="mt-0.5 block truncate text-sm font-semibold text-ink">
                {latestEvent.title}
              </span>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-ink-muted transition-transform group-hover:translate-x-0.5 group-hover:text-pitch-800" />
          </Link>
        )}
      </section>

      {/* Compact Expandable Announcements Strip — Keeps standings above the fold on mobile */}
      <AnnouncementsCarousel announcements={announcements} />

      {/* Primary Competition Surface */}
      <HomeCompetitionTabs
        seasons={seasons}
        activeSeasonId={activeSeason?.id ?? null}
        annualStandings={annualStandings}
        historicalStandings={historicalStandings}
        cupEditionName={cupEditionName}
        cupTies={cupTies}
        initialView={initialView}
        viewerPlayerId={session.playerId}
      />

      {/* Embedded Official Calendar on Home */}
      <section
        id="calendario"
        aria-label="Calendario oficial"
        className="pt-2"
      >
        <CalendarInteractiveView
          key={calendar.selectedSeasonId}
          seasons={calendar.seasons}
          selectedSeasonId={calendar.selectedSeasonId}
          events={calendar.events}
          groupedByMonth={calendar.groupedByMonth}
          initialMonth={calendar.initialMonth}
          embedded
        />
      </section>
    </div>
  );
}
