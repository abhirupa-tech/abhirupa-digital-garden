import type { WritingItem } from '@/lib/writing';

// Fill for the image section when a piece has no cover and no tone was passed.
const DEFAULT_TONE = 'bg-[#f2cfb8] text-[#3a1d12] dark:bg-[#7a3b24] dark:text-[#fbeee2]';

/**
 * The Writing index card on phones. Every piece gets the same two-part block,
 * whatever its format, so the list reads as one even column:
 *
 *   image section   the cover at 2:1; pieces without one get a tinted panel
 *                   with their format set large, in the same 2:1 box
 *   header section  date · format, title, a two-line description, then
 *                   read time and section
 *
 * The image box is fixed; the header grows with its text, so card heights
 * follow the content without any empty bands. Sizes come from the mobile
 * type system (text-m-*), so the cards match every other page.
 */
export function BlockCardMobile({ item, tone = DEFAULT_TONE }: { item: WritingItem; tone?: string }) {
  return (
    <a
      data-tilt
      data-vt
      href={item.href}
      className="group flex flex-col overflow-hidden rounded-[14px] bg-[#fffcf1] dark:bg-secondary-bg shadow-[0px_1px_3px_rgba(0,0,0,0.15)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight"
    >
      <div className={`relative aspect-[2/1] overflow-hidden ${item.cover ? 'bg-tertiary-bg' : tone || DEFAULT_TONE}`}>
        {item.cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.cover}
            alt={item.coverAlt}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 group-active:scale-[1.02]"
          />
        ) : (
          <span aria-hidden="true" className="flex h-full flex-col justify-between p-5">
            <span className="font-rounded text-m-label font-semibold uppercase tracking-[0.14em] opacity-70">
              {item.section}
            </span>
            <span className="font-display text-m-title font-medium italic leading-none opacity-90">{item.type}</span>
          </span>
        )}
      </div>

      <div className="flex flex-col px-5 pb-5 pt-4">
        <span className="font-rounded text-m-label font-semibold uppercase tracking-[0.12em] text-parchment-faint">
          {item.dateLabel} · {item.type}
        </span>
        <h2 className="mt-2 font-display text-m-heading font-semibold leading-[1.2] tracking-[-0.01em] text-parchment">
          {item.title}
        </h2>
        {item.description && (
          <p className="mt-2 line-clamp-2 font-rounded text-m-sub leading-[1.45] text-secondary-text">
            {item.description}
          </p>
        )}
        <span className="mt-3 flex justify-between gap-3 border-t border-hairline pt-3 font-rounded text-m-label font-medium text-parchment-muted">
          <span>{item.minutes} min read</span>
          <span>{item.section}</span>
        </span>
      </div>
    </a>
  );
}
