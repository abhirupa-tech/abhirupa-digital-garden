import type { ReactNode } from 'react';

/** Maps markdown's `p` — the body text workhorse. */
export function Paragraph({ children }: { children: ReactNode }) {
  return (
    <p className="mb-4 font-rounded text-m-body font-normal leading-[1.55] text-parchment last:mb-0 sm:mb-8 sm:leading-[1.7] sm:text-[1.2rem]">
      {children}
    </p>
  );
}
