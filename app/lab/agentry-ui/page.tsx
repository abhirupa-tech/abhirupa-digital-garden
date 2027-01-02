import type { Metadata } from 'next';
import { site } from '@/lib/site';
import { labProjectBySlug } from '@/lib/lab';
import { Footer } from '@/components/Footer';
import { Reveal } from '@/components/motion/Reveal';

const project = labProjectBySlug['agentry-ui'];

const STORYBOOK_URL = 'https://abhirupa-tech.github.io/blood-web-component/';
const REPO_URL = 'https://github.com/abhirupa-tech/blood-web-component';

const DESCRIPTION =
  'agentry-ui by Abhirupa Mitra: web components that show what AI agents write (streamed Markdown, code changes, tool calls, approval requests, JSON and large tables), with parsing in Blood compiled to WebAssembly.';

export const metadata: Metadata = {
  title: 'agentry-ui — Web Components for Agent Output',
  description: DESCRIPTION,
  alternates: { canonical: project.href },
  openGraph: {
    type: 'article',
    url: `${site.url}${project.href}`,
    title: `agentry-ui · ${site.name}`,
    description: DESCRIPTION,
    siteName: site.name,
    locale: site.locale,
    images: [{ url: '/lab/agentry-ui/storybook.webp', width: 2000, height: 1083, alt: 'agentry-ui Storybook' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: `agentry-ui · ${site.name}`,
    description: DESCRIPTION,
    images: ['/lab/agentry-ui/storybook.webp'],
  },
};

const ELEMENTS: [string, string, string][] = [
  ['<agentry-markdown>', 'A reply, whole or streamed', 'Blood'],
  ['<agentry-sources>', 'The sources behind a reply', 'TypeScript'],
  ['<agentry-diff>', 'What changed between two texts', 'Blood'],
  ['<agentry-table>', 'CSV you can sort, filter and scroll', 'Blood'],
  ['<agentry-reasoning>', 'An agent’s reasoning, closed at first', 'Blood'],
  ['<agentry-json>', 'JSON as a tree', 'TypeScript'],
  ['<agentry-tool-call>', 'A tool call’s inputs, status and result', 'TypeScript'],
  ['<agentry-request>', 'Approvals and questions', 'TypeScript'],
];

function JsonLd() {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareSourceCode',
    name: 'agentry-ui',
    description: DESCRIPTION,
    url: `${site.url}${project.href}`,
    codeRepository: REPO_URL,
    programmingLanguage: ['TypeScript', 'WebAssembly'],
    author: { '@type': 'Person', name: site.name, url: site.url },
    isPartOf: { '@type': 'WebSite', url: site.url, name: site.name },
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />;
}

function Button({ href, children, primary = false }: { href: string; children: string; primary?: boolean }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 font-rounded text-sm font-medium transition-colors duration-300 ${
        primary
          ? 'bg-highlight-strong text-white hover:bg-highlight'
          : 'border border-hairline text-parchment hover:border-highlight/60 hover:text-highlight'
      }`}
    >
      {children} <span aria-hidden="true">↗</span>
    </a>
  );
}

export default function AgentryUiPage() {
  return (
    <div className="lg:pl-20">
      <JsonLd />
      <main className="zone scroll-mt-24 py-16 md:py-24">
        <Reveal className="max-w-3xl">
          <div className="flex items-baseline gap-4">
            <span className="font-display text-lg text-sand/90">Lab</span>
            <span className="label text-parchment-muted">0.1.0 alpha</span>
          </div>
          <h1 className="mt-4 font-display text-hero font-medium leading-[1.05] text-parchment">agentry-ui</h1>
          <p className="mt-6 font-rounded text-xl font-light leading-relaxed text-parchment-muted">
            Web components that show what AI agents write: streamed Markdown, code changes, tool calls,
            approval requests, JSON and large tables. Parsing runs in Blood, compiled to WebAssembly, and a
            thin TypeScript layer decides what may appear on the page. No runtime dependencies, any framework.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button href={STORYBOOK_URL} primary>
              Open the Storybook
            </Button>
            <Button href={REPO_URL}>Source on GitHub</Button>
          </div>
        </Reveal>

        {/* The Storybook, as a framed browser window that opens the real thing. */}
        <Reveal delay={0.06} className="mt-12 md:mt-16">
          <a
            href={STORYBOOK_URL}
            target="_blank"
            rel="noreferrer"
            aria-label="Open the agentry-ui Storybook"
            data-vt-hero="media"
            className="group block overflow-hidden rounded-2xl border border-black/[0.12] bg-[#f6f6f4] shadow-[0_24px_60px_-30px_rgba(40,25,10,0.35)] transition-[border-color,transform] duration-500 hover:-translate-y-0.5 hover:border-highlight/50 dark:border-white/[0.1]"
          >
            <div className="flex items-center gap-2 border-b border-black/[0.08] bg-white/80 px-4 py-2.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
              <span className="ml-3 truncate font-rounded text-xs text-black/45">
                abhirupa-tech.github.io/blood-web-component
              </span>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/lab/agentry-ui/storybook.webp"
              alt="The agentry-ui Storybook on its AG-UI replay page: a list of AG-UI events on the left, and on the right the rendered reasoning, a refund_order tool call waiting for the user, and an approval request with Approve and Deny buttons."
              width={2000}
              height={1083}
              className="block h-auto w-full"
            />
          </a>
        </Reveal>

        <Reveal className="mx-auto mt-16 max-w-3xl md:mt-24">
          <h2 className="font-display text-2xl font-medium text-parchment md:text-3xl">The elements</h2>
          <ul className="mt-6 divide-y divide-hairline border-y border-hairline">
            {ELEMENTS.map(([tag, shows, engine]) => (
              <li key={tag} className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 py-4 sm:grid-cols-[14rem_1fr_auto] sm:items-baseline">
                <code className="font-mono text-sm text-highlight-strong">{tag}</code>
                <span className="col-span-2 row-start-2 font-rounded text-base text-parchment-muted sm:col-span-1 sm:row-start-auto">
                  {shows}
                </span>
                <span className="label col-start-2 row-start-1 text-parchment-faint sm:col-start-auto sm:row-start-auto">{engine}</span>
              </li>
            ))}
          </ul>
          <p className="mt-6 font-rounded text-base leading-relaxed text-parchment-muted">
            <code className="font-mono text-sm">agentry-ui/ag-ui</code> connects AG-UI events to the elements, and{' '}
            <code className="font-mono text-sm">agentry-ui/a2ui</code> lets agents choose components through A2UI. The
            Storybook also has a security lab, a theme builder and a benchmark you can run in your own browser.
          </p>
        </Reveal>
      </main>
      <Footer />
    </div>
  );
}
