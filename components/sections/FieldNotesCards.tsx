import type { Zone } from '@/lib/data';
import type { ContentEntry } from '@/lib/content';
import { formatDate } from '@/lib/format';
import { cloudinaryUrl } from '@/lib/cloudinary';
import { Reveal } from '../motion/Reveal';
import { TypeBadge } from '../TypeBadge';
import { SectionHeader } from './SectionHeader';
import { ViewAllLink } from './ViewAllLink';
import { FieldNotesSwipe } from './FieldNotesSwipe';
import { toWritingItem } from '@/lib/writing';

/**
 * Field Notes as a column of split cards: one piece per row, the cover image
 * filling the left half and the type · date · title · summary the right half.
 * The tall 50/50 rows give the column enough height to stand level with The
 * Practice list it shares a row with, so neither side dangles short.
 */
export function FieldNotesCards({ zone, entries }: { zone: Zone; entries: ContentEntry[] }) {
  // Entries arrive newest-first (getSectionEntries), so the latest post leads;
  // the home preview shows the six most recent.
  const items = entries.slice(0, 6);
  return (
    <div>
      <SectionHeader zone={zone} from="right" />

      {/* Phones: an endless swipeable row of photo cards. */}
      <div className="mt-8 sm:hidden">
        <FieldNotesSwipe items={items.map(toWritingItem)} />
      </div>

      {/* sm and up: the split cards. */}
      <div className="mt-9 hidden space-y-5 sm:block">
        {items.map((entry, i) => (
          <Reveal from="right" delay={0.08 * i} key={entry.slug} as="article">
            <a
              href={`/${entry.section}/${entry.slug}/`}
              // Minimalist row: a thin hairline frame with the cover flush to the
              // edge — no inner padding on the image, so it reads as one clean tile.
              // A fixed height (with the title and summary clamped to two lines
              // each) keeps every card the same size whatever its text length.
              // Border warms to rust on hover.
              className="group flex min-h-[7.5rem] items-stretch sm:h-[9.5rem] sm:min-h-0 overflow-hidden rounded-xl border border-black/[0.12] bg-[#fcfbf8]/80 transition-all duration-300 hover:-translate-y-0.5 hover:border-highlight/60 hover:bg-white hover:shadow-sm dark:border-white/[0.08] dark:bg-white/[0.035] dark:hover:border-highlight/60 dark:hover:bg-white/[0.06]"
            >
              {/* Left — the cover image, flush to the card edge. A near-square
                  width paired with the row-height stretch keeps it roughly 1:1. */}
              <div className="w-2/5 shrink-0 overflow-hidden md:w-1/4">
                {entry.cover ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={cloudinaryUrl(entry.cover, { width: 800 })}
                    alt={entry.title}
                    className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                  />
                ) : (
                  <div className="h-full w-full bg-linear-to-br from-sand-deep via-sand to-sand-soft" />
                )}
              </div>

              {/* Right — the writing */}
              <div className="flex min-w-0 flex-1 flex-col justify-center px-3 py-3 sm:px-4 sm:py-2">
                <div className="flex flex-wrap items-center gap-2">
                  <TypeBadge type={entry.type} />
                  {entry.date && (
                    <time className="label text-parchment-faint">{formatDate(entry.date)}</time>
                  )}
                </div>
                <h3 className="mt-1.5 t-home-title sm:line-clamp-2 text-parchment transition-colors duration-300 group-hover:text-highlight">
                  {entry.title}
                </h3>
                {entry.description && (
                  <p className="mt-1.5 line-clamp-2 hidden t-card-sub text-parchment/80 sm:block">
                    {entry.description}
                  </p>
                )}
              </div>
            </a>
          </Reveal>
        ))}
      </div>

      <Reveal from="right" delay={0.2} className="mt-6">
        <ViewAllLink href={`/${zone.id}/`} count={entries.length} />
      </Reveal>
    </div>
  );
}
