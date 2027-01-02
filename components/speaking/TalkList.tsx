import { slidesReady, type Talk } from '@/lib/speaking';
import { formatDate } from '@/lib/format';
import { site } from '@/lib/site';
import { LivePill, PhotoBackdrop } from './PhotoBackdrop';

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

export function ArrowUpRight({ className = '' }: { className?: string }) {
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
    <a
      data-vt
      data-vt-media
      data-tilt="1"
      href={`/speaking/${talk.id}/`}
      className="group relative isolate block overflow-hidden rounded-[1.75rem] bg-[#1c1410] px-6 py-12 sm:px-10 md:min-h-[26rem] md:py-16 lg:px-16 lg:py-20"
    >
      <PhotoBackdrop watermark={talk.event} src={talk.image} position={talk.imagePosition} />

      <div className="flex flex-wrap items-center gap-3">
        <LivePill>Next up</LivePill>
        <span className="font-rounded text-xs font-semibold uppercase tracking-[0.16em] text-white/80">
          {talk.event} {talk.edition}
        </span>
      </div>

      <h2 className="mt-6 max-w-4xl font-display text-m-title font-medium leading-[1.08] tracking-[-0.01em] text-[#fbf6f0] [text-wrap:balance] sm:text-[2.9rem] lg:text-[3.8rem]">
        {talk.title || 'Talk title coming soon'}
      </h2>

      <div className="mt-12 flex flex-wrap items-end justify-between gap-6">
        <dl className="flex flex-wrap gap-x-10 gap-y-4">
          {facts.map(([k, v]) => (
            <div key={k} className="border-l border-white/25 pl-4">
              <dt className="font-rounded text-m-label sm:text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-white/70">{k}</dt>
              <dd className="mt-1 font-rounded text-sm font-semibold text-white">{v}</dd>
            </div>
          ))}
        </dl>
        <span className="inline-flex items-center gap-3 rounded-full bg-[#fbf6f0] py-2 pl-5 pr-2 font-rounded text-sm font-semibold text-[#1c1410] transition-colors duration-300 group-hover:bg-white">
          View session
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#a83a12] text-white transition-transform duration-300 group-hover:rotate-45">
            <ArrowUpRight className="h-3.5 w-3.5" />
          </span>
        </span>
      </div>
    </a>
  );
}

/* ── The agenda ──────────────────────────────────────────────────────────── */

function Row({ talk, n, upcoming }: { talk: Talk; n: number; upcoming: boolean }) {
  const up = materials(talk);
  return (
    <li className="border-b border-hairline">
      <a
        data-vt
        href={`/speaking/${talk.id}/`}
        className="group grid grid-cols-[2.75rem_1fr_auto] items-start gap-x-4 py-5 sm:grid-cols-[3.5rem_1fr_11rem_auto] sm:gap-x-6"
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
          <span className="mt-2 flex flex-wrap gap-x-3 gap-y-1 font-rounded text-xs font-medium uppercase tracking-[0.12em]">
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
      </a>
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
    </ol>
  );
}

/* ── Speaking requests ───────────────────────────────────────────────────── */

/** A call to action, styled apart from the agenda so it doesn't read as a session. */
export function InvitePanel() {
  return (
    <div className="flex flex-col gap-6 rounded-[1.75rem] bg-secondary-bg p-6 sm:flex-row sm:items-center sm:justify-between sm:px-10 sm:py-8">
      <div className="max-w-xl">
        <span className="label text-highlight">Speaking requests</span>
        <p className="mt-3 font-display text-2xl font-medium text-parchment md:text-3xl">Want me at your event?</p>
        <p className="mt-2 font-rounded text-base leading-relaxed text-secondary-text">
          I talk about agentic interfaces, frontend performance and designing for AI, at conferences, meetups and
          team sessions.
        </p>
      </div>
      <a
        href={`mailto:${site.email}?subject=Speaking%20invitation`}
        className="group inline-flex shrink-0 items-center gap-3 self-start rounded-full bg-[#a83a12] py-2 pl-5 pr-2 font-rounded text-sm font-semibold text-white transition-colors duration-300 hover:bg-[#8f3010] sm:self-auto"
      >
        Invite me to speak
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20">
          <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:-translate-y-px group-hover:translate-x-px" />
        </span>
      </a>
    </div>
  );
}
