import type { ReactNode } from 'react';

/**
 * A short numbered list of highlights: hairline rows with a number, the story,
 * and a small photo in a fixed right-hand column. Read, not clicked: no frames,
 * no hover states. Only links inside the text are links.
 *
 *   <Rewind>
 *     <RewindItem n="001" when="Bengaluru · Nov 26" title="My first conference talk" image="/now/x.webp">
 *       One sentence about it.
 *     </RewindItem>
 *   </Rewind>
 */
export function Rewind({ children }: { children: ReactNode }) {
  return <ol className="my-8 border-t border-hairline sm:my-10">{children}</ol>;
}

export function RewindItem({
  n,
  when,
  title,
  image,
  imagePosition = 'center',
  children,
}: {
  n: string;
  when: string;
  title: string;
  image?: string;
  imagePosition?: string;
  children?: ReactNode;
}) {
  return (
    <li className="grid grid-cols-[2rem_1fr_4.5rem] items-start gap-x-4 border-b border-hairline py-6 sm:grid-cols-[3rem_1fr_7.5rem] sm:gap-x-8 sm:py-8">
      <span className="pt-1 font-rounded text-xs font-semibold tabular-nums text-parchment-faint">{n}</span>
      <div className="min-w-0">
        <span className="block font-rounded text-xs font-semibold uppercase tracking-[0.16em] text-highlight">{when}</span>
        <span className="mt-2 block font-display text-xl font-medium leading-snug text-parchment md:text-2xl">{title}</span>
        {/* Body copy arrives as MDX paragraphs; flatten their outer margins. */}
        {children && (
          <div className="mt-2 max-w-[34rem] font-rounded text-m-sub leading-normal text-secondary-text sm:text-base sm:leading-relaxed [&>p]:m-0 [&>p]:font-rounded [&>p]:text-[length:inherit] [&>p]:leading-[inherit] [&>p]:text-secondary-text">
            {children}
          </div>
        )}
      </div>
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={image}
          alt=""
          loading="lazy"
          style={{ objectPosition: imagePosition }}
          className="aspect-[4/5] w-full rounded-lg object-cover ring-1 ring-black/[0.06] dark:ring-white/[0.08]"
        />
      ) : (
        <span aria-hidden="true" />
      )}
    </li>
  );
}
