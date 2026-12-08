import type { ReactNode } from 'react';
import { slidesReady, type Talk } from '@/lib/speaking';
import { formatDate } from '@/lib/format';
import { Reveal } from '@/components/motion/Reveal';
import { DeckViewer } from './DeckViewer';
import { ArrowUpRight, talkWhen } from './TalkList';
import { LivePill, PhotoBackdrop } from './PhotoBackdrop';

/*
 * One talk's page, in the same quiet agenda style as the Speaking index:
 *
 *   hero     the conference photo under a dark scrim, title and key facts
 *   01       the recording beside a short "about this talk"
 *   02       the agenda: the proposal's points as numbered rows
 *   03       materials: slides, source and demo as numbered ↗ rows,
 *            then the on-page deck viewer when slides exist
 *
 * Everything outside the hero uses the theme tokens (parchment, hairline,
 * highlight), so contrast follows light and dark mode.
 */

function pad(n: number) {
  return String(n).padStart(3, '0');
}

/** "Label: body" → ["Label", "body"], for proposal points written that way. */
function splitPoint(p: string): [string, string] {
  const i = p.indexOf(':');
  if (i > 0 && i < 60) {
    const body = p.slice(i + 1).trim();
    return [p.slice(0, i).trim(), body.charAt(0).toUpperCase() + body.slice(1)];
  }
  return [p, ''];
}

function SectionHead({ n, kicker, title, aside }: { n: string; kicker: string; title: string; aside?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <span className="font-rounded text-xs font-semibold uppercase tracking-[0.16em] text-parchment-faint">
          {n} · <span className="text-highlight">{kicker}</span>
        </span>
        <h2 className="mt-3 font-display text-3xl font-medium text-parchment md:text-4xl">{title}</h2>
      </div>
      {aside}
    </div>
  );
}

/* ── Hero ────────────────────────────────────────────────────────────────── */

function Hero({ talk, upcoming }: { talk: Talk; upcoming: boolean }) {
  const facts: [string, string][] = [
    ['Date', talkWhen(talk)],
    ['Time', talk.time || 'TBA'],
    ['Where', [talk.location, talk.stage].filter(Boolean).join(' · ') || 'TBA'],
    ['Format', talk.format || 'Talk'],
  ];
  const link =
    'group inline-flex items-center gap-1.5 rounded-full border border-white/30 px-4 py-2 font-rounded text-sm font-semibold text-white transition-colors hover:border-white hover:bg-white hover:text-[#1c1410]';

  return (
    <header className="group relative isolate overflow-hidden rounded-[1.75rem] bg-[#1c1410] px-6 py-10 sm:px-10 md:py-14 lg:px-14">
      <PhotoBackdrop watermark={talk.event} />

      <div className="flex flex-wrap items-center gap-3">
        {upcoming && <LivePill>Upcoming</LivePill>}
        <span className="font-rounded text-xs font-semibold uppercase tracking-[0.16em] text-white/80">
          {talk.event} {talk.edition}
        </span>
      </div>

      <h1 className="mt-6 max-w-4xl font-display text-[2rem] font-medium leading-[1.08] tracking-[-0.01em] text-[#fbf6f0] [text-wrap:balance] sm:text-[2.6rem] lg:text-[3.4rem]">
        {talk.title || 'Talk title coming soon'}
      </h1>

      <dl className="mt-10 flex flex-wrap gap-x-10 gap-y-4">
        {facts.map(([k, v]) => (
          <div key={k} className="border-l border-white/25 pl-4">
            <dt className="font-rounded text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-white/70">{k}</dt>
            <dd className="mt-1 font-rounded text-sm font-semibold text-white">{v}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-10 flex flex-wrap items-center justify-between gap-6">
        <ul className="flex flex-wrap gap-2" aria-label="Topics">
          {talk.topics.map((t) => (
            <li key={t} className="rounded-full bg-white/10 px-3 py-1 font-rounded text-xs font-medium text-white/90 backdrop-blur-sm">
              {t}
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2">
          {talk.sessionUrl && (
            <a href={talk.sessionUrl} target="_blank" rel="noopener noreferrer" className={link}>
              Session page <ArrowUpRight className="h-3 w-3" />
            </a>
          )}
          {talk.eventUrl && (
            <a href={talk.eventUrl} target="_blank" rel="noopener noreferrer" className={link}>
              Speaker page <ArrowUpRight className="h-3 w-3" />
            </a>
          )}
        </div>
      </div>
    </header>
  );
}

/* ── 01 · The talk ───────────────────────────────────────────────────────── */

function VideoStage({ talk }: { talk: Talk }) {
  if (talk.youtubeId) {
    return (
      <div className="aspect-video overflow-hidden rounded-[1.25rem] bg-black">
        <iframe
          className="h-full w-full"
          src={`https://www.youtube-nocookie.com/embed/${talk.youtubeId}`}
          title={`${talk.title} — recording`}
          loading="lazy"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      </div>
    );
  }

  const when = talk.date ? formatDate(talk.date) : 'the conference';
  return (
    <figure className="relative flex aspect-video flex-col justify-between overflow-hidden rounded-[1.25rem] bg-[#140d09] p-5 sm:p-6">
      <div aria-hidden="true" className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-[#d1480f]/20 blur-3xl" />
      <div className="relative flex min-w-0 items-center gap-2">
        <span className="shrink-0 rounded bg-white/10 px-2 py-0.5 font-rounded text-[0.65rem] font-bold uppercase tracking-[0.16em] text-white/80">
          Recording
        </span>
        <span className="min-w-0 truncate font-display text-sm text-white/80">{talk.title}</span>
      </div>
      <div className="relative flex flex-col items-center gap-3 text-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#fbf6f0] text-[#1c1410]">
          <svg viewBox="0 0 24 24" aria-hidden="true" className="ml-1 h-6 w-6" fill="currentColor">
            <path d="M8 5.5v13l10.5-6.5L8 5.5Z" />
          </svg>
        </span>
        <figcaption>
          <span className="block font-display text-xl text-[#fbf6f0] sm:text-2xl">Recording coming soon</span>
          <span className="mt-1 block font-rounded text-sm text-white/75">It goes up on YouTube after {when}.</span>
        </figcaption>
      </div>
      {/* A player bar, at rest. */}
      <div aria-hidden="true" className="relative flex items-center gap-3">
        <span className="h-1 flex-1 rounded-full bg-white/15">
          <span className="block h-full w-[12%] rounded-full bg-[#d1480f]" />
        </span>
        <span className="font-rounded text-[0.7rem] tabular-nums text-white/60">0:00</span>
      </div>
    </figure>
  );
}

function TheTalk({ talk, intro }: { talk: Talk; intro: string }) {
  return (
    <section className="pt-16 md:pt-24">
      <Reveal>
        <SectionHead n="01" kicker="The talk" title="Watch the session" />
      </Reveal>
      <div className="mt-8 grid gap-8 lg:grid-cols-12 lg:gap-10">
        <Reveal className="min-w-0 lg:col-span-8">
          <VideoStage talk={talk} />
        </Reveal>
        <Reveal delay={0.08} className="min-w-0 lg:col-span-4">
          <div className="border-t border-hairline pt-5 lg:border-t-0 lg:pt-0">
            <span className="font-rounded text-xs font-semibold uppercase tracking-[0.16em] text-parchment-faint">
              About this talk
            </span>
            {intro ? (
              <p className="mt-4 font-body text-lg leading-relaxed text-secondary-text">{intro}</p>
            ) : (
              <p className="mt-4 font-body text-lg leading-relaxed text-parchment-faint">The abstract is on its way.</p>
            )}
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ── 02 · Agenda ─────────────────────────────────────────────────────────── */

function Agenda({ points }: { points: string[] }) {
  return (
    <section className="pt-16 md:pt-24">
      <Reveal>
        <SectionHead n="02" kicker="Agenda" title="What it covers" />
      </Reveal>
      <Reveal delay={0.06}>
        <ol className="mt-8 border-t border-hairline">
          {points.map((p, i) => {
            const [head, body] = splitPoint(p);
            return (
              <li key={p.slice(0, 32)} className="grid grid-cols-[2.75rem_1fr] gap-x-4 border-b border-hairline py-6 sm:grid-cols-[3.5rem_1fr] sm:gap-x-6">
                <span className="pt-1.5 font-rounded text-xs font-semibold tabular-nums text-parchment-faint">{pad(i + 1)}</span>
                <span>
                  <span className="block font-display text-xl font-medium leading-snug text-parchment md:text-2xl">{head}</span>
                  {body && <span className="mt-2 block max-w-3xl font-rounded text-base leading-relaxed text-secondary-text">{body}</span>}
                </span>
              </li>
            );
          })}
        </ol>
      </Reveal>
    </section>
  );
}

/* ── 03 · Materials ──────────────────────────────────────────────────────── */

function MaterialRow({ n, title, detail, href, soon }: { n: number; title: string; detail: string; href?: string; soon: string }) {
  const inner = (
    <>
      <span className="font-rounded text-xs font-semibold tabular-nums text-parchment-faint">{pad(n)}</span>
      <span className="min-w-0">
        <span
          className={`block font-display text-xl font-medium leading-snug md:text-2xl ${
            href ? 'text-parchment transition-colors duration-300 group-hover:text-highlight' : 'text-parchment-muted'
          }`}
        >
          {title}
        </span>
        <span className="mt-1 block truncate font-rounded text-sm text-parchment-muted">{detail}</span>
      </span>
      {href ? (
        <span className="flex h-9 w-9 items-center justify-center rounded-full border border-hairline text-parchment transition-colors duration-300 group-hover:border-highlight group-hover:bg-highlight group-hover:text-primary-bg">
          <ArrowUpRight className="h-3.5 w-3.5" />
        </span>
      ) : (
        <span className="font-rounded text-xs font-medium uppercase tracking-[0.12em] text-parchment-faint">{soon}</span>
      )}
    </>
  );
  const cls = 'group grid grid-cols-[2.75rem_1fr_auto] items-center gap-x-4 py-6 sm:grid-cols-[3.5rem_1fr_auto] sm:gap-x-6';
  return (
    <li className="border-b border-hairline">
      {href ? (
        <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
          {inner}
        </a>
      ) : (
        <div className={cls}>{inner}</div>
      )}
    </li>
  );
}

function Materials({ talk, n }: { talk: Talk; n: string }) {
  const repo = talk.repos.find((r) => r.href && r.kind !== 'demo');
  const demo = talk.repos.find((r) => r.href && r.kind === 'demo');
  const ready = slidesReady(talk);
  const soon = talk.date ? `After ${formatDate(talk.date)}` : 'After the talk';

  return (
    <section className="pt-16 md:pt-24">
      <Reveal>
        <SectionHead n={n} kicker="Materials" title="Slides, source and demo" />
      </Reveal>
      <Reveal delay={0.06}>
        <ol className="mt-8 border-t border-hairline">
          <MaterialRow
            n={1}
            title="Slide deck"
            detail={ready ? 'Every slide, as a PDF' : 'The full deck, diagrams included'}
            href={ready ? talk.slidesUrl : undefined}
            soon={soon}
          />
          <MaterialRow
            n={2}
            title="Source on GitHub"
            detail={repo ? repo.href.replace(/^https?:\/\/github\.com\//, '') : 'The code behind every demo'}
            href={repo?.href}
            soon={soon}
          />
          <MaterialRow
            n={3}
            title={demo ? `${demo.name} live demo` : 'Live demo'}
            detail={demo?.description || 'A hosted demo you can try in the browser'}
            href={demo?.href}
            soon={soon}
          />
        </ol>
      </Reveal>
      {talk.slideImages && talk.slidesUrl && (
        <Reveal delay={0.1}>
          <div className="mt-10">
            <DeckViewer
              title={talk.title || `${talk.event} slides`}
              pdfHref={talk.slidesUrl}
              pdfSize="14 MB"
              dir={talk.slideImages.dir}
              count={talk.slideImages.count}
              availableAt={talk.slidesAvailableAt}
              openAtBuild={ready}
            />
          </div>
        </Reveal>
      )}
    </section>
  );
}

/* ── One talk ────────────────────────────────────────────────────────────── */

export function TalkSection({ talk }: { talk: Talk }) {
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = !talk.date || talk.date >= today;
  const [intro = '', ...points] = talk.abstract
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <article id={talk.id} className="scroll-mt-24">
      <Reveal>
        <Hero talk={talk} upcoming={upcoming} />
      </Reveal>
      <TheTalk talk={talk} intro={intro} />
      {points.length > 0 && <Agenda points={points} />}
      <Materials talk={talk} n={points.length > 0 ? '03' : '02'} />
    </article>
  );
}
