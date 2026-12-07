"use client";

import { useId, useRef, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Pin } from "lucide-react";
import type { Announcement } from "@/lib/types/domain";
import { cn } from "@/lib/utils";

interface AnnouncementsCarouselProps {
  announcements: Announcement[];
}

export function AnnouncementsCarousel({
  announcements,
}: AnnouncementsCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const baseId = useId();
  const slidePanelId = `${baseId}-slide`;
  const drawerId = `${baseId}-drawer`;

  const count = announcements.length;
  const safeIndex = count > 0 ? Math.min(activeIndex, count - 1) : 0;
  const current = count > 0 ? announcements[safeIndex] : null;

  const goPrev = () => {
    if (count <= 1) return;
    setActiveIndex((prev) => (prev - 1 + count) % count);
  };

  const goNext = () => {
    if (count <= 1) return;
    setActiveIndex((prev) => (prev + 1) % count);
  };

  const handleTabKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    idx: number
  ) => {
    if (count <= 1) return;
    let nextIdx: number | null = null;
    if (e.key === "ArrowRight") {
      nextIdx = (idx + 1) % count;
    } else if (e.key === "ArrowLeft") {
      nextIdx = (idx - 1 + count) % count;
    } else if (e.key === "Home") {
      nextIdx = 0;
    } else if (e.key === "End") {
      nextIdx = count - 1;
    }
    if (nextIdx === null) return;
    e.preventDefault();
    setActiveIndex(nextIdx);
    tabRefs.current[nextIdx]?.focus();
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const touch = e.touches[0];
    touchStartX.current = touch?.clientX ?? null;
    touchStartY.current = touch?.clientY ?? null;
  };

  const handleTouchCancel = () => {
    touchStartX.current = null;
    touchStartY.current = null;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (
      touchStartX.current === null ||
      touchStartY.current === null ||
      count <= 1
    ) {
      touchStartX.current = null;
      touchStartY.current = null;
      return;
    }
    const touch = e.changedTouches[0];
    const endX = touch?.clientX ?? touchStartX.current;
    const endY = touch?.clientY ?? touchStartY.current;
    const dx = endX - touchStartX.current;
    const dy = endY - touchStartY.current;
    touchStartX.current = null;
    touchStartY.current = null;
    if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      if (dx < 0) {
        goNext();
      } else {
        goPrev();
      }
    }
  };

  return (
    <div
      role="region"
      className="border-y border-rule bg-surface-subtle text-ink"
      aria-roledescription={count > 1 ? "carousel" : undefined}
      aria-label="Tablero de anuncios oficiales"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchCancel}
    >
      <div className="flex items-center justify-between gap-2 px-3 py-1.5 sm:px-4">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          aria-controls={drawerId}
          className="flex min-h-10 min-w-0 flex-1 items-center gap-2.5 text-left"
        >
          <span className="font-display shrink-0 border-r border-rule pr-2.5 text-xs font-extrabold uppercase tracking-wider text-pitch-800">
            Tablero de Anuncios
          </span>
          {current ? (
            <span className="flex min-w-0 items-center gap-1.5 text-sm font-medium text-ink">
              {current.isPinned && (
                <Pin className="h-3.5 w-3.5 shrink-0 text-leather-600" aria-hidden="true" />
              )}
              <span className="truncate">{current.title}</span>
            </span>
          ) : (
            <span className="truncate text-xs text-ink-muted">
              No hay comunicados oficiales escritos en el pizarrón por el momento.
            </span>
          )}
        </button>

        {current && (
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            aria-controls={drawerId}
            className="inline-flex min-h-10 shrink-0 items-center gap-1 px-2 text-xs font-bold text-leather-700 transition-colors hover:text-ink"
          >
            <span>{count > 1 ? `${safeIndex + 1}/${count}` : "1 aviso"}</span>
            {expanded ? (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        )}
      </div>

      {expanded && current && (
        <div
          id={drawerId}
          className="border-t border-rule bg-surface px-3.5 py-3 sm:px-4"
        >
          {count > 1 && (
            <span className="sr-only" aria-live="polite" aria-atomic="true">
              Anuncio {safeIndex + 1} de {count}: {current.title}
            </span>
          )}

          <div
            id={slidePanelId}
            role={count > 1 ? "tabpanel" : undefined}
            aria-labelledby={count > 1 ? `${baseId}-tab-${safeIndex}` : undefined}
          >
            <article key={current.id} className="space-y-1">
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-1.5 text-sm font-bold text-ink">
                  {current.isPinned && (
                    <Pin className="h-3.5 w-3.5 shrink-0 text-leather-600" aria-hidden="true" />
                  )}
                  <span>{current.title}</span>
                </div>
                {current.isPinned && (
                  <span className="font-display shrink-0 rounded-sm border border-leather-600/35 bg-leather-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-leather-700">
                    Fijado
                  </span>
                )}
              </div>
              <p className="text-sm leading-relaxed text-ink-muted">
                {current.body}
              </p>
            </article>
          </div>

          {count > 1 && (
            <div className="mt-3 flex items-center justify-between border-t border-rule/70 pt-2">
              <div
                className="flex items-center gap-1"
                role="tablist"
                aria-label="Seleccionar anuncio"
              >
                {announcements.map((ann, idx) => {
                  const isSelected = idx === safeIndex;
                  return (
                    <button
                      key={ann.id}
                      ref={(el) => {
                        tabRefs.current[idx] = el;
                      }}
                      id={`${baseId}-tab-${idx}`}
                      type="button"
                      role="tab"
                      tabIndex={isSelected ? 0 : -1}
                      aria-selected={isSelected}
                      aria-controls={slidePanelId}
                      aria-label={`Ver anuncio ${idx + 1}: ${ann.title}`}
                      onClick={() => setActiveIndex(idx)}
                      onKeyDown={(e) => handleTabKeyDown(e, idx)}
                      className="inline-flex min-h-10 min-w-8 items-center justify-center rounded-sm px-1"
                    >
                      <span
                        className={cn(
                          "block h-1.5 rounded-sm transition-all motion-reduce:transition-none",
                          isSelected
                            ? "w-6 bg-pitch-800"
                            : "w-2 bg-rule-strong hover:bg-ink-muted"
                        )}
                      />
                    </button>
                  );
                })}
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Anuncio anterior"
                  className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-sm border border-rule bg-paper text-ink transition-colors hover:border-rule-strong"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Siguiente anuncio"
                  className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-sm border border-rule bg-paper text-ink transition-colors hover:border-rule-strong"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
