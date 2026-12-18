/**
 * Talks, one entry per appearance. The Speaking page renders each as its own
 * section: the talk (recording + proposal), the slide deck, and the code.
 *
 * Every media field is optional. Leave it empty and the page shows a styled
 * "coming soon" placeholder in its place; fill it in and the real thing
 * renders — no component changes needed.
 */

export type TalkRepo = {
  name: string;
  href: string;
  description: string;
  /** Short status chip, e.g. "Live" or "Coming soon". */
  status?: string;
  /** 'demo' for a hosted, runnable demo; omitted for a source repository. */
  kind?: 'demo';
};

export type Talk = {
  /** URL slug: the talk lives at /speaking/<id>/ */
  id: string;
  event: string;
  edition: string;
  /** Talk title. Empty while it's still being finalised. */
  title: string;
  /** Abstract / proposal; separate paragraphs with a blank line. Empty shows a placeholder. */
  abstract: string;
  /** ISO date of the session, or empty if not announced. */
  date: string;
  /**
   * What to show while the exact session date isn't announced, e.g. the
   * conference's dates ("Apr 14 – 19, 2027"). Ignored once `date` is set.
   */
  dateLabel?: string;
  /** City the conference is in, e.g. "Singapore". */
  location?: string;
  /** Session time slot as printed on the agenda, e.g. "10:00 – 10:30". */
  time: string;
  /** Stage or room. */
  stage: string;
  /** Session format, e.g. "Talk" or "Keynote". */
  format: string;
  /** Topic chips from the conference agenda. */
  topics: string[];
  /** The speaker page on the conference site. */
  eventUrl: string;
  /** The session's own page on the agenda. */
  sessionUrl: string;
  /** YouTube video id (the part after `v=`), once the recording is up. */
  youtubeId: string;
  /** Public link to the slide deck (PDF, Google Slides, Speaker Deck…). */
  slidesUrl: string;
  /**
   * Slide images for the on-page deck viewer: `count` files named 01.webp,
   * 02.webp… under `dir`. Omit to show only a link to `slidesUrl`.
   */
  slideImages?: { dir: string; count: number };
  /** ISO instant before which the deck stays locked (view + download), e.g. the talk's start. */
  slidesAvailableAt?: string;
  /** Background photo for this talk's dark cards; defaults to the shared conference photo. */
  image?: string;
  /** CSS object-position for `image`, e.g. 'right center'. */
  imagePosition?: string;
  repos: TalkRepo[];
};

export const talks: Talk[] = [
  {
    id: 'react-summit-asia-2027',
    event: 'React Summit Asia',
    edition: '2027',
    title: 'Building Frontends for Always-on Agents: Designing for State, Sync, and Interrupts and Notifications',
    abstract:
      'Over the past few months, OpenAI’s dots, Meta’s Muse and Google’s Gemini Spark have all launched agents that keep working long after the user has closed the tab. Running an agent around the clock is no longer the hard part, but building the app around it still is, because most of what we know about frontend engineering assumes the user is there, sends a request and waits for a response.',
    date: '',
    dateLabel: 'Apr 14 – 19, 2027',
    location: 'Singapore',
    time: '',
    stage: '',
    format: 'Talk',
    topics: ['Agentic AI', 'React', 'State Management', 'Design Systems'],
    eventUrl: 'https://gitnation.com/person/abhirupa-mitra',
    sessionUrl:
      'https://gitnation.com/contents/building-frontends-for-always-on-agents-designing-for-state-sync-and-interrupts-and-notifications',
    youtubeId: '',
    slidesUrl: '',
    repos: [],
  },
  {
    id: 'ai-coding-summit-asia-2027',
    event: 'AI Coding Summit Asia',
    edition: '2027',
    image: '/speaking/ai-coding-summit-asia-2027/cover.webp',
    title: 'From Figma to Production-Ready: Letting agents build, test, and ship your UI',
    abstract: [
      "I've spent a lot of time going back and forth between Figma and code, checking whether a padding value was 12 or 16, and fixing things in review that really should have been right the first time. So I started handing more of that work to agents that read designs through Figma MCP, and I'm genuinely excited to share what actually ended up working, because it has changed how I spend my days as a frontend engineer.",
      "I'll walk through the full setup I use to go from a Figma frame to a pull request. The agent pulls the design through Figma MCP and follows our team's conventions through agent skills, so it builds things the way we would instead of inventing its own patterns. It then opens the page in a browser, tests it, and takes screenshots so I can check whether it really matches the design. Finally, it opens the PR and keeps working through review comments and failing checks until everything passes.",
      "You'll leave with a clear picture of how to set this up for your own team and codebase, and an honest sense of where a person still needs to stay in the loop.",
    ].join('\n\n'),
    date: '',
    dateLabel: 'Apr 15 – 20, 2027',
    location: 'Singapore',
    time: '',
    stage: '',
    format: 'Talk',
    topics: ['Agentic AI', 'Figma MCP', 'Frontend', 'Best Practices'],
    eventUrl: 'https://gitnation.com/person/abhirupa-mitra',
    sessionUrl:
      'https://gitnation.com/contents/from-figma-to-production-ready-letting-agents-build-test-and-ship-your-ui',
    youtubeId: '',
    slidesUrl: '',
    repos: [],
  },
  {
    id: 'wearedevelopers-2026',
    event: 'WeAreDevelopers',
    edition: 'Conference India 2026',
    image: '/speaking/wearedevelopers-2026/cover.webp',
    imagePosition: 'right center',
    title: 'React Under Fire: Rendering Performance for Streaming Agent UIs',
    abstract: [
      'A single streamed agent response can trigger dozens of React state updates a second. This talk takes apart the rendering and state problems unique to agentic UIs, drawing on production work and a public benchmark of rendering strategies under agent event streams.',
      'State architecture: why partial and final text are different shapes, and why classic Redux patterns buckle under token streams.',
      'Implementation tradeoffs: a streaming library versus a custom buffering layer, and where useSyncExternalStore fits, live-coded with real measurements.',
      'Standards: what the AG-UI protocol pins down for agent-to-UI communication, and what it leaves to you.',
    ].join('\n\n'),
    date: '2026-11-26',
    time: '10:00 – 10:30',
    stage: 'Stage 4',
    format: 'Talk',
    topics: ['Agentic AI', 'React', 'Web Performance', 'AI Standards', 'UI/UX'],
    eventUrl: 'https://www.wearedevelopers.com/conference-india/speakers/abhirupa-mitra',
    sessionUrl:
      'https://www.wearedevelopers.com/conference-india/agenda/sessions/react-under-fire-rendering-performance-for-streaming-agent-uis-1288492',
    youtubeId: '',
    slidesUrl: '/speaking/wearedevelopers-2026/React-Under-Fire.pdf',
    slideImages: { dir: '/speaking/wearedevelopers-2026/slides', count: 33 },
    repos: [
      {
        name: 'we-are-developers',
        href: 'https://github.com/abhirupa-tech/we-are-developers',
        description: 'Everything from the talk: the code samples, demos and notes.',
        status: 'Repo',
      },
      {
        name: 'MockGPT',
        href: 'https://abhirupa-tech.github.io/we-are-developers/',
        kind: 'demo',
        description: 'Replay a recorded LLM stream through three React state strategies, with a live render profiler.',
        status: 'Live demo',
      },
    ],
  },
];

/** True once the deck exists and its release time (if any) has passed. */
export function slidesReady(talk: Talk, now = Date.now()): boolean {
  if (!talk.slidesUrl) return false;
  return !talk.slidesAvailableAt || now >= Date.parse(talk.slidesAvailableAt);
}

export function getTalk(id: string): Talk | undefined {
  return talks.find((t) => t.id === id);
}

/** Upcoming talks soonest-first, then past talks newest-first. Undated talks count as upcoming. */
export function splitTalks(today = new Date().toISOString().slice(0, 10)) {
  const upcoming = talks
    .filter((t) => !t.date || t.date >= today)
    .sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'));
  const past = talks.filter((t) => t.date && t.date < today).sort((a, b) => b.date.localeCompare(a.date));
  return { upcoming, past };
}
