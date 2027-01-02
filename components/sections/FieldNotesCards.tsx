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
  // the home preview shows the five most recent.
  const items = entries.slice(0, 5);
  return (
    <div>
      <SectionHeader zone={zone} from="right" />

      {/* Phones: an endless swipeable row of photo cards. */}
      <div className="mt-8 sm:hidden">
        <FieldNotesSwipe items={items.map(toWritingItem)} />
      </div>

      {/* sm and up: padded rows with an inset cover. */}
      <div className="mt-9 hidden space-y-4 sm:block">
        {items.map((entry, i) => (
          <Reveal from="right" delay={0.08 * i} key={entry.slug} as="article">
            <a
              data-tilt="2"
              data-vt
              href={`/${entry.section}/${entry.slug}/`}
              // A soft, padded row: the cover inset with its own rounded frame on
              // the left, then type · date, the title and a two-line summary. Title and
              // summary are clamped to two lines each, and the text column has a
              // fixed minimum height (badge row + 2 + 2 lines), so every card is
              // the same height; short text leaves its spare space at the bottom,
              // and the cover stretches to fill the card. Hover warms the fill to peach and the
              // border and title to rust.
              className="group flex items-stretch gap-4 rounded-2xl border border-black/[0.08] bg-[#fffcf1] p-2.5 shadow-[0_1px_2px_rgba(60,40,20,0.05)] transition-colors duration-300 hover:border-highlight/45 hover:bg-[#fbebdf] md:gap-5 dark:border-white/[0.08] dark:bg-white/[0.035] dark:hover:border-highlight/50 dark:hover:bg-[#2a1d15]"
            >
              <div className="w-[30%] shrink-0 overflow-hidden rounded-xl border border-black/[0.06] md:w-[28%] dark:border-white/[0.06]">
                {entry.cover ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={cloudinaryUrl(entry.cover, { width: 800 })}
                    alt={entry.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                  />
                ) : (
                  <div className="h-full w-full bg-linear-to-br from-sand-deep via-sand to-sand-soft" />
                )}
              </div>

              <div className="flex min-h-[8.375rem] min-w-0 flex-1 flex-col py-1 pr-2">
                <div className="flex flex-wrap items-center gap-2">
                  <TypeBadge type={entry.type} />
                  {entry.date && (
                    <time className="label text-parchment-faint">{formatDate(entry.date)}</time>
                  )}
                </div>
                <h3 className="mt-1.5 line-clamp-2 t-home-title text-parchment transition-colors duration-300 group-hover:text-highlight-strong dark:group-hover:text-highlight">
                  {entry.title}
                </h3>
                {entry.description && (
                  <p className="mt-1 line-clamp-2 t-card-sub leading-snug text-secondary-text">{entry.description}</p>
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
