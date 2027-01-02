import type { Metadata } from 'next';
import { compileMDX } from 'next-mdx-remote/rsc';
import { getNowEntries } from '@/lib/content';
import { formatDate } from '@/lib/format';
import { site } from '@/lib/site';
import { Footer } from '@/components/Footer';
import { typographyComponents } from '@/components/typography';

const DESCRIPTION =
  'What Abhirupa Mitra is working on, writing and thinking about right now: a short, dated log, updated every month or two.';

export const metadata: Metadata = {
  title: 'Now',
  description: DESCRIPTION,
  alternates: { canonical: '/now/' },
  openGraph: {
    type: 'website',
    title: `Now · ${site.name}`,
    description: DESCRIPTION,
    url: `${site.url}/now/`,
    siteName: site.name,
    locale: site.locale,
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: `Now · ${site.name}` }],
  },
};

/**
 * A "now" page laid out as a timeline: newest update at the top, each one a
 * dot on a hairline with its month in a left rail, written as plain
 * paragraphs. Each update is a Markdown file in content/_now.
 */
export default async function NowPage() {
  const entries = await Promise.all(
    getNowEntries().map(async (e) => ({
      ...e,
      content: (
        await compileMDX({ source: e.body, components: typographyComponents })
      ).content,
    })),
  );

  const updated = entries[0]?.date ? formatDate(entries[0].date) : null;

  return (
    <>
      <main className="zone max-w-5xl pt-24 pb-16 md:pt-28 md:pb-24">
        <header className="max-w-3xl md:pl-[10.5rem]">
          <span className="label">Now</span>
          <h1 className="mt-3 font-display text-section font-medium leading-[1.05] text-parchment">
            What I&rsquo;m doing now
          </h1>
          <p className="mt-4 font-rounded text-m-sub leading-snug text-secondary-text sm:text-lg sm:leading-relaxed">
            A short, dated log of what I&rsquo;m working on, writing and thinking about,
            updated every month or two.
            {updated && <span className="text-parchment-faint"> Last updated {updated}.</span>}
          </p>
        </header>

        {/* The timeline: a date rail on the left (md+), a hairline with one
            dot per update, and the update on the right as plain paragraphs. */}
        <ol className="mt-12 md:mt-16">
          {entries.map((e, i) => {
            const d = e.date ? new Date(`${e.date}T00:00:00`) : null;
            const latest = i === 0;
            return (
              <li key={e.slug} className="md:grid md:grid-cols-[8rem_1fr] md:gap-x-10">
                <div className="hidden pt-1 text-right md:block">
                  {d && (
                    <>
                      <span className="block font-display text-3xl font-medium leading-none text-parchment">
                        {d.toLocaleDateString('en-US', { month: 'short' })}
                      </span>
                      <span className="mt-1.5 block font-rounded text-xs font-semibold uppercase tracking-[0.16em] text-parchment-faint">
                        {d.getFullYear()}
                      </span>
                    </>
                  )}
                </div>

                <div
                  className={`relative border-l border-hairline pl-7 md:pl-10 ${
                    i === entries.length - 1 ? 'pb-4' : 'pb-14 md:pb-20'
                  }`}
                >
                  <span aria-hidden="true" className="absolute -left-[5px] top-2 flex h-[9px] w-[9px]">
                    {latest && (
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-highlight/50 motion-reduce:animate-none" />
                    )}
                    <span
                      className={`relative inline-flex h-[9px] w-[9px] rounded-full ${
                        latest ? 'bg-highlight' : 'border border-parchment-faint bg-primary-bg'
                      }`}
                    />
                  </span>

                  <p className="font-rounded text-xs font-semibold uppercase tracking-[0.16em] text-parchment-faint">
                    {latest && <span className="mr-3 text-highlight">Latest</span>}
                    {e.date && formatDate(e.date)}
                  </p>
                  <h2 className="mt-3 font-display text-3xl font-medium leading-tight text-parchment md:text-[2.3rem]">{e.title}</h2>
                  <div className="article-body mt-5 max-w-[40rem] flow-root md:mt-7 [&_figure_img]:rounded-lg">
                    {e.content}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </main>
      <Footer />
    </>
  );
}
