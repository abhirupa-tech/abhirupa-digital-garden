import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { compileMDX } from 'next-mdx-remote/rsc';
import { getEntries, getEntry, getRelatedEntries, type ContentEntry } from '@/lib/content';
import { zoneById, visibleZones, type Zone } from '@/lib/data';
import { site } from '@/lib/site';
import { cloudinaryUrl } from '@/lib/cloudinary';
import { SideNav } from '@/components/SideNav';
import { Footer } from '@/components/Footer';
import { ArticleFooter } from '@/components/ArticleFooter';
import { ArticleEnd } from '@/components/ArticleEnd';
import { ArticleNavigator } from '@/components/ArticleNavigator';
import { Callout, Heading, Subtitle, TagList, typographyComponents } from '@/components/typography';
import { formatDate, readingTime } from '@/lib/format';

type PageParams = { section: string; slug: string };

/** Absolute, trailing-slash canonical URL for a piece. */
function pieceUrl(section: string, slug: string) {
  return `${site.url}/${section}/${slug}/`;
}

/** OG/Twitter image for a piece — its cover if set, else the site default. */
function pieceImage(entry: ContentEntry) {
  return entry.cover ? cloudinaryUrl(entry.cover, { width: 1200 }) : '/og-image.png';
}

/**
 * A Medium-style article page for a single /content piece. The body is
 * authored as MDX and rendered through the typography component set, so
 * standard markdown and explicit component tags both work in the source file.
 */
export function generateStaticParams() {
  return visibleZones.flatMap((zone) =>
    getEntries(zone.id)
      // Curated references (entries with an external `link`) live elsewhere —
      // their cards link out, so we don't build an internal page for them.
      .filter((entry) => !entry.link)
      .map((entry) => ({ section: zone.id, slug: entry.slug })),
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<PageParams>;
}): Promise<Metadata> {
  const { section, slug } = await params;
  const zone = zoneById[section];
  const entry = getEntry(section, slug);
  if (!zone || !entry) return {};

  const url = pieceUrl(section, slug);
  const description = entry.description || site.description;
  const image = pieceImage(entry);

  return {
    title: entry.title,
    description,
    authors: [{ name: site.name, url: site.url }],
    creator: site.name,
    publisher: site.name,
    category: zone.kicker,
    alternates: { canonical: url },
    // Placeholder drafts stay out of the index (thin/duplicate content hurts
    // the whole domain) — but they still carry full metadata, so flipping
    // `draft: false` on real copy makes them index-ready instantly.
    robots: entry.draft
      ? { index: false, follow: true }
      : {
          index: true,
          follow: true,
          googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 },
        },
    openGraph: {
      type: 'article',
      url,
      title: entry.title,
      description,
      siteName: site.name,
      locale: site.locale,
      publishedTime: entry.date || undefined,
      modifiedTime: entry.date || undefined,
      authors: [site.url],
      section: zone.kicker,
      tags: entry.tags,
      images: [{ url: image, width: 1200, height: 630, alt: entry.title }],
    },
    twitter: {
      card: 'summary_large_image',
      title: entry.title,
      description,
      images: [image],
    },
  };
}

/**
 * Article + Breadcrumb structured data. The author and publisher point (by
 * @id) at the Person/WebSite nodes declared once in the root layout, so search
 * engines resolve every piece back to a single authoritative identity.
 */
function ArticleStructuredData({
  zone,
  entry,
  url,
}: {
  zone: Zone;
  entry: ContentEntry;
  url: string;
}) {
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BlogPosting',
        '@id': `${url}#article`,
        headline: entry.title,
        description: entry.description || site.description,
        url,
        mainEntityOfPage: { '@type': 'WebPage', '@id': url },
        image: pieceImage(entry),
        datePublished: entry.date || undefined,
        dateModified: entry.updated || entry.date || undefined,
        author: { '@id': `${site.url}/#person` },
        publisher: { '@id': `${site.url}/#person` },
        isPartOf: { '@id': `${site.url}/#website` },
        articleSection: zone.kicker,
        keywords: [...entry.tags, zone.kicker].join(', '),
        inLanguage: 'en-US',
        // This site stays canonical; sameAs just notes the piece is also
        // mirrored on Medium, without ceding search ranking to it.
        ...(entry.medium ? { sameAs: [entry.medium] } : {}),
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${url}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${site.url}/` },
          // The section's own hub page, not a homepage fragment — the crumb has
          // to name a real indexable URL for the hierarchy to mean anything.
          { '@type': 'ListItem', position: 2, name: zone.kicker, item: `${site.url}/${zone.id}/` },
          { '@type': 'ListItem', position: 3, name: entry.title, item: url },
        ],
      },
    ],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(graph) }}
    />
  );
}

export default async function PiecePage({ params }: { params: Promise<PageParams> }) {
  const { section, slug } = await params;
  const zone = zoneById[section];
  const entry = zone ? getEntry(section, slug) : null;
  // External references have no internal page — they're reached via their link.
  if (!zone || !entry || entry.link) notFound();

  const url = pieceUrl(section, slug);
  // Three most-related pieces across the whole garden, for the end-of-article
  // "you might also like" cross-links (ranked by shared tags, then recency).
  const related = getRelatedEntries(section, slug, 3);

  const { content } = await compileMDX({
    source: entry.body,
    components: typographyComponents,
    // Content is authored locally by the site owner, not remote/untrusted —
    // safe to allow JS expressions in JSX props (e.g. `<Citation n={1} />`),
    // which next-mdx-remote strips by default as an XSS precaution.
    options: { blockJS: false },
  });

  return (
    <>
      <ArticleStructuredData zone={zone} entry={entry} url={url} />
      <SideNav />
      <div className="lg:pl-20">
        <main>
          {entry.cover && (
            // Header image: the same width as the article column (zone-read
            // shares its gutters), cropped to a wide band.
            <figure className="zone-read pt-20 sm:pt-24">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                data-vt-hero="media"
                src={cloudinaryUrl(entry.cover, { width: 2000 })}
                alt={entry.coverAlt || entry.title}
                fetchPriority="high"
                className="aspect-16/9 w-full rounded-xs border border-parchment/10 object-cover sm:aspect-2/1"
              />
              {entry.coverCaption && (
                <figcaption className="mt-3 text-center font-rounded text-m-label sm:text-[0.75rem] uppercase tracking-label text-parchment-faint">
                  {entry.coverCaption}
                </figcaption>
              )}
            </figure>
          )}
          <article
            className={`zone-read pb-10 sm:pb-16 ${
              entry.cover ? 'pt-8 sm:pt-12 md:pt-16' : 'pt-10 sm:pt-16 md:pt-28'
            }`}
          >
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <span className="font-display text-lg text-sand/70">{zone.index}</span>
              <span className="label">{entry.type}</span>
              {entry.updated && entry.updated !== entry.date && (
                <span className="label text-parchment-faint">
                  Updated <time dateTime={entry.updated}>{formatDate(entry.updated)}</time>
                </span>
              )}
            </div>

            {/* xl+: the "In this piece" rail starts beside the body, so the
                title and dek run on into the rail's gutter (w-52 + gap). */}
            <div className="xl:-mr-52">
              <Heading level={1} className="mt-4">
                {entry.title}
              </Heading>
              {entry.description && (
                // Phones: the dek in the rust accent (the deeper shade, for 4.5:1+ at this size).
                <Subtitle className="max-sm:text-highlight-strong">{entry.description}</Subtitle>
              )}
            </div>

            {/* Byline: who, how long, when — the commitment cost at a glance. */}
            <div className="mt-6 flex items-center gap-3 sm:mt-8">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={site.avatar}
                alt=""
                width={44}
                height={44}
                className="h-11 w-11 rounded-full border border-parchment/10 object-cover"
              />
              <div className="min-w-0 font-rounded leading-tight">
                <Link href="/about/" className="text-base text-parchment transition-colors duration-300 hover:text-highlight">
                  {site.name}
                </Link>
                <p className="mt-1 text-sm text-parchment-faint">
                  {readingTime(entry.body)} min read
                  {entry.date && (
                    <>
                      {' · '}
                      <time dateTime={entry.date}>{formatDate(entry.date)}</time>
                    </>
                  )}
                </p>
              </div>
            </div>
            <TagList tags={entry.tags} />

            {entry.audience && (
              <div className="mt-8 sm:mt-10">
                <Callout variant="aside" label="Assumed audience">
                  <p className="font-rounded text-base leading-relaxed text-parchment sm:text-lg">
                    {entry.audience}
                  </p>
                </Callout>
              </div>
            )}

            {/* Positioned wrapper: the navigator's rail spans only the body. */}
            <div className="relative">
              <div className={`article-body ${entry.audience ? 'mt-6 sm:mt-10' : 'mt-9 sm:mt-16'}`}>
                {content}
              </div>

              <ArticleEnd />
              <ArticleNavigator />
            </div>
          </article>

          <ArticleFooter entry={entry} related={related} />
        </main>

        <Footer />
      </div>
    </>
  );
}
