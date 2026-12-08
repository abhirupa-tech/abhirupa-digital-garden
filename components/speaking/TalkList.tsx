import Link from 'next/link';
import { slidesReady, type Talk } from '@/lib/speaking';
import { formatDate } from '@/lib/format';
import { site } from '@/lib/site';

/*
 * The Speaking index, kept deliberately quiet: a single "next up" feature,
 * then every session as a numbered row on hairline rules, like a printed
 * conference agenda. No fills or shapes; type, spacing and one accent colour
 * (highlight) carry it, so contrast holds in both themes.
 */

/** "Nov 26, 2026", or the conference window while the session date is TBA. */
export function talkWhen(t: Talk): string {
  if (t.date) return formatDate(t.date);
  return t.dateLabel || 'Date TBA';
}

function pad(n: number) {
  return String(n).padStart(3, '0');
}

function ArrowUpRight({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className={className} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4.5 11.5 11.5 4.5M5.5 4.5h6v6" />
    </svg>
  );
}

/** Which materials are up: "Slides · Code · Demo", or nothing yet. */
function materials(t: Talk): string[] {
  const out: string[] = [];
  if (t.youtubeId) out.push('Video');
  if (slidesReady(t)) out.push('Slides');
  if (t.repos.some((r) => r.href && r.kind !== 'demo')) out.push('Code');
  if (t.repos.some((r) => r.href && r.kind === 'demo')) out.push('Demo');
  return out;
}

/* ── Next up ─────────────────────────────────────────────────────────────── */

export function NextUp({ talk }: { talk: Talk }) {
  const facts: [string, string][] = [
    ['When', talkWhen(talk)],
    ['Where', [talk.location, talk.stage].filter(Boolean).join(' · ') || 'TBA'],
    ['Format', talk.format || 'Talk'],
  ];

  return (
    <Link
      href={`/speaking/${talk.id}/`}
      className="group relative block overflow-hidden border-y border-hairline py-10 md:py-14"
    >
      {/* Oversized event name, a watermark behind the title. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-6 -right-4 hidden select-none whitespace-nowrap font-display text-[8rem] font-semibold uppercase leading-none tracking-[-0.03em] text-parchment/[0.035] lg:block"
      >
        {talk.event}
      </span>

      <div className="relative flex items-center gap-3">
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-highlight/60 motion-reduce:animate-none" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-highlight" />
        </span>
        <span className="label text-highlight">Next up</span>
        <span className="font-rounded text-xs font-semibold uppercase tracking-[0.16em] text-parchment-muted">
          {talk.event} {talk.edition}
        </span>
      </div>

      <h2 className="relative mt-5 max-w-4xl font-display text-[2rem] font-medium leading-[1.08] tracking-[-0.01em] text-parchment transition-colors duration-300 group-hover:text-highlight sm:text-[2.6rem] lg:text-[3.2rem]">
        {talk.title || 'Talk title coming soon'}
      </h2>

      <div className="relative mt-8 flex flex-wrap items-end justify-between gap-6">
        <dl className="flex flex-wrap gap-x-10 gap-y-4">
          {facts.map(([k, v]) => (
            <div key={k}>
              <dt className="font-rounded text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-parchment-faint">{k}</dt>
              <dd className="mt-1 font-rounded text-sm font-semibold text-parchment">{v}</dd>
            </div>
          ))}
        </dl>
        <span className="inline-flex items-center gap-2 font-rounded text-sm font-semibold text-parchment">
          View session
          <span className="flex h-10 w-10 items-center justify-center rounded-full border border-hairline transition-colors duration-300 group-hover:border-highlight group-hover:bg-highlight group-hover:text-primary-bg">
            <ArrowUpRight className="h-4 w-4" />
          </span>
        </span>
      </div>
    </Link>
  );
}

/* ── The agenda ──────────────────────────────────────────────────────────── */

function Row({ talk, n, upcoming }: { talk: Talk; n: number; upcoming: boolean }) {
  const up = materials(talk);
  return (
    <li className="border-b border-hairline">
      <Link
        href={`/speaking/${talk.id}/`}
        className="group grid grid-cols-[2.75rem_1fr_auto] items-start gap-x-4 py-6 sm:grid-cols-[3.5rem_1fr_11rem_auto] sm:gap-x-6 md:py-7"
      >
        <span className="pt-1.5 font-rounded text-xs font-semibold tabular-nums text-parchment-faint">{pad(n)}</span>

        <span className="min-w-0">
          <span className="block font-display text-xl font-medium leading-snug text-parchment transition-colors duration-300 group-hover:text-highlight md:text-2xl">
            {talk.title || 'Talk title coming soon'}
          </span>
          <span className="mt-2 block font-rounded text-sm text-parchment-muted">
            {talk.event} {talk.edition}
            {talk.location && <> · {talk.location}</>}
            {/* Phones: the date column is hidden, so it rides along here. */}
            <span className="sm:hidden"> · {talkWhen(talk)}</span>
          </span>
          <span className="mt-3 flex flex-wrap gap-x-3 gap-y-1 font-rounded text-xs font-medium uppercase tracking-[0.12em]">
            {upcoming ? (
              <span className="text-highlight">Upcoming</span>
            ) : up.length > 0 ? (
              up.map((m) => (
                <span key={m} className="text-parchment-muted">
                  {m}
                </span>
              ))
            ) : (
              <span className="text-parchment-faint">Materials soon</span>
            )}
          </span>
        </span>

        <span className="hidden pt-1.5 text-right font-rounded text-sm text-parchment-muted sm:block">{talkWhen(talk)}</span>

        <span className="flex h-9 w-9 items-center justify-center rounded-full border border-hairline text-parchment transition-colors duration-300 group-hover:border-highlight group-hover:bg-highlight group-hover:text-primary-bg">
          <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:-translate-y-px group-hover:translate-x-px" />
        </span>
      </Link>
    </li>
  );
}

export function Agenda({ upcoming, past }: { upcoming: Talk[]; past: Talk[] }) {
  const rows = [...upcoming.map((t) => ({ t, up: true })), ...past.map((t) => ({ t, up: false }))];
  return (
    <ol className="border-t border-hairline">
      {rows.map(({ t, up }, i) => (
        <Row key={t.id} talk={t} n={i + 1} upcoming={up} />
      ))}
      <li className="border-b border-hairline">
        <a
          href={`mailto:${site.email}?subject=Speaking%20invitation`}
          className="group grid grid-cols-[2.75rem_1fr_auto] items-center gap-x-4 py-6 sm:grid-cols-[3.5rem_1fr_auto] sm:gap-x-6 md:py-7"
        >
          <span className="font-rounded text-xs font-semibold tabular-nums text-parchment-faint">{pad(rows.length + 1)}</span>
          <span>
            <span className="block font-display text-xl italic text-parchment-muted transition-colors duration-300 group-hover:text-highlight md:text-2xl">
              Your stage next?
            </span>
            <span className="mt-1 block font-rounded text-sm text-parchment-faint">
              Agentic interfaces, frontend performance and designing for AI.
            </span>
          </span>
          <span className="font-rounded text-sm font-semibold text-parchment underline decoration-hairline underline-offset-4 transition-colors group-hover:decoration-highlight">
            Invite me
          </span>
        </a>
      </li>
    </ol>
  );
}
