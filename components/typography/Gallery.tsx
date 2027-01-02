import type { ReactNode } from 'react';

/** Puts the figures inside it side by side on wider screens, cropped to one height. */
export function Gallery({ children }: { children: ReactNode }) {
  return (
    <div className="my-10 grid gap-4 sm:grid-cols-2 [&_figure]:!my-0 [&_figure]:!mx-0 [&_figure_img]:aspect-[4/3] [&_figure_img]:w-full [&_figure_img]:object-cover">
      {children}
    </div>
  );
}
