import type { ReactNode } from 'react';

/**
 * Maps markdown's `ul` / `ol` / `li`. Tuned to sit beside the body Paragraph:
 * same rounded face and near-black tone, with rust markers. Keep list
 * items *tight* in the source (no blank lines between them) so MDX doesn't
 * wrap each item in a Paragraph — the `[&>p]` overrides below are a safety net
 * for loose lists, collapsing the oversized body-paragraph look back down.
 */

const listItemText =
  'font-rounded text-m-body sm:text-[1.2rem] font-normal leading-[1.5] sm:leading-[1.6] text-parchment marker:text-rust [&>p]:mb-0 [&>p]:font-rounded [&>p]:text-m-body sm:[&>p]:text-[1.2rem] [&>p]:font-normal [&>p]:leading-[1.6] [&>p]:text-parchment';

/** Maps markdown's `ul`. */
export function UnorderedList({ children }: { children: ReactNode }) {
  return <ul className="my-6 list-disc space-y-2.5 pl-6 sm:my-9 sm:space-y-4">{children}</ul>;
}

/** Maps markdown's `ol`. */
export function OrderedList({ children }: { children: ReactNode }) {
  return <ol className="my-6 list-decimal space-y-2.5 pl-6 sm:my-9 sm:space-y-4">{children}</ol>;
}

/** Maps markdown's `li`. */
export function ListItem({ children }: { children: ReactNode }) {
  return <li className={`pl-1.5 ${listItemText}`}>{children}</li>;
}
