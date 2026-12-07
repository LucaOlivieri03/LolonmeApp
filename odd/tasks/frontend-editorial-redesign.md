# Frontend Editorial Redesign (Alternativa A)
Branch: `feat/editorial-frontend-redesign`
Status: completed

## Specs
- S1: Apply Alternativa A editorial visual direction (warm paper `#f5f2ea` default, clean dark "Edición Nocturna" `#111210` with warm bone/brass and zero neon mint, unboxed hairline sections replacing nested SaaS cards, unified federation palette without purple/pink/sky-blue full fills on tabs/rows, remove `shadow-xs` and eyebrows from `error.tsx`/`not-found.tsx`).
- S2: Strict copy rule — never include the word "boletín" / "Boletín" anywhere in the UI; do not modify existing phrases/copy except changing the main title from `LOLONMEBOL` to `LOLONMEAPP`.
- S3: Fix `AppHeader` layout collisions on mobile (`390px`) and narrow desktop (`~1024px`), remove dead-end `Blog (Pronto)` from primary header nav, restore above-the-fold standings on mobile `/` via compact expandable announcements strip (themed cleanly in light and dark modes), remove redundant desktop `Accesos de fecha` card, and URL-sync `HomeCompetitionTabs` (`?view=annual|historical|cup`).
- S4: Redesign `StandingsTable` with Alternativa A editorial anatomy: unboxed `border-y-2` ledger, sticky `<thead>`, flush-left `4px` zone rail (`#1` Gold, `#2–#7` Pitch Green, `#8–#9` Leather Orange — matching cutlines & legend 100%), tonal `PTS` column, vertical hairline between Team Record and Individual stats, sortable columns, clean MVP numeral (no bordered pill), no boxy rank squares, highlight logged-in viewer row, 1-tap mobile `Posiciones | Rendimiento` toggle with zero horizontal scroll, `min-h-10` player links, `<caption>`, `<abbr title>`, accessible cutlines (no `aria-hidden="true"`).
- S5: Redesign Admin tables & workspace (`AdminPozoTab`: clean ledger with solid paid dot vs subtle unpaid dot instead of `<Check />` on unpaid cells, pinned `Mes` + `Cuota`, `<caption>`; `AdminPlayersTab`: read-only roster rows with on-demand `Editar` toggle per row; `AdminWorkspaceShell`: collapsible/secondary "Habilitar año", distinct tab icons, URL-synced tabs).
- S6: Polish `Stats`, `Partidos`, `Calendario`, `Reglas`, and `CupBracketView`: replace Recharts in `StatsCharts` with pure-CSS editorial bar meters; reduce filter overload in `Stats`/`Partidos`/`Calendario`; fix `Aplazado` dot color and `leather-700` consistency; eliminate nested bordered cards and decorative heading icons; add `<caption>` to `MatchVotingPanel` and `reglas/page.tsx` tables; ensure `CupBracketView` fits cleanly at `1280px`.

## Tasks
- [x] T1 (S1, S2) | route: inline | Tokens, themes (`globals.css`, `layout.tsx`, `ThemeSwitcher.tsx`), `error.tsx`, `not-found.tsx`, `DESIGN.md` | commit: pending (git .git/refs read-only in sandbox)
- [x] T2 (S2, S3) | route: inline | `AppHeader`, Home `/` above-the-fold, `AnnouncementsCarousel`, `HomeCompetitionTabs` | commit: pending
- [x] T3 (S2, S4) | route: inline | `StandingsTable` editorial redesign + mobile `Posiciones | Rendimiento` toggle | commit: pending
- [x] T4 (S2, S5) | route: delegated (`d10900e2-4549-45fe-853a-d070c256b821`) | Admin tables (`AdminPozoTab`, `AdminPlayersTab`, `AdminWorkspaceShell`) | commit: pending
- [x] T5 (S2, S6) | route: delegated (`e1501465-6ac3-4646-8450-cc2bb9891486`) | `StatsCharts` pure-CSS bars, filter reduction (`Stats`, `Partidos`, `Calendario`), `CupBracketView`, `MatchVotingPanel`, `reglas/page.tsx` | commit: pending
- [x] T6 (S1–S6) | route: inline | Full `typecheck`, `test`, and live browser visual verification (desktop 1280px, 1024px, mobile 390px, light/dark) | commit: pending

## Log
- L1: "/impeccable hace una critica total al frontend del proyecto, me dijeorn que parece cualqueir app generica generada por una ia, sobretodo en las tablas. Analiza todo y presentame alternativas"
- L2: "presentame cada estética de alguna manera para yo poder decidir, o las levantas localmente como mockups en 3 puertos distintos, o haces capturas y las dejas en una carpeta en tmp. 2. 1 / 3. todo"
- L3: "alternativa A, no incluyas la palabra boletin, en tema de frases no modifiques nada salvo el titulo que dice LOLONMEBOL, pasala a LOLONMEAPP"
