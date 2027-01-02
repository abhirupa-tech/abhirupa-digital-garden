import type { ReactNode } from 'react';

/**
 * A short numbered list of milestones, in the same agenda style as the
 * Speaking pages: 001, 002… on hairline rules, a place/date kicker, a title
 * and one line of body. For year-end recaps on the Now page.
 *
 *   <Rewind>
 *     <RewindItem n="001" when="Bengaluru · Nov 26" title="My first conference talk">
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
  children,
}: {
  n: string;
  when: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <li className="grid grid-cols-[2.5rem_1fr] gap-x-4 border-b border-hairline py-6 sm:grid-cols-[3rem_1fr] sm:gap-x-6">
      <span className="pt-1 font-rounded text-xs font-semibold tabular-nums text-parchment-faint">{n}</span>
      <div className="min-w-0">
        <span className="block font-rounded text-xs font-semibold uppercase tracking-[0.16em] text-highlight">{when}</span>
        <span className="mt-2 block font-display text-xl font-medium leading-snug text-parchment md:text-2xl">{title}</span>
        {/* Body copy arrives as MDX paragraphs; flatten their outer margins. */}
        {children && (
          <div className="mt-2 font-rounded text-m-sub leading-normal text-secondary-text sm:text-base sm:leading-relaxed [&>p]:m-0 [&_figure]:mt-5 [&_figure]:max-w-sm [&>p]:font-rounded [&>p]:text-[length:inherit] [&>p]:leading-[inherit] [&>p]:text-secondary-text">
            {children}
          </div>
        )}
      </div>
    </li>
  );
}
