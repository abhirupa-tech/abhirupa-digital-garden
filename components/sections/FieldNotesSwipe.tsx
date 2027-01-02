'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { WritingItem } from '@/lib/writing';

/**
 * Field Notes on phones: an endless, swipeable row of tall cards. Each card
 * is the cover photo fading into a deep tone, with the title, a two-line
 * summary, two chips and a "Read" pill on top (light text on the solid
 * lower half, well above 7:1).
 *
 * Swipe is native scrolling with snap points, so momentum and flicks feel
 * like the platform. The loop: the list renders three times and starts in
 * the middle copy; when scrolling settles in an outer copy it jumps, without
 * animation, to the same card in the middle copy, so there is never an end.
 * The scrollbar is hidden; dots and the neighbours peeking in at the edges
 * show there is more. Cards off-centre sit slightly smaller and dimmer.
 */

// Deep tones for the lower half of each card, after the reference: teal,
// olive, plum, and the site's own rust and ink.
const TONES = ['#1d3a3f', '#3b3d22', '#3a1f2d', '#4a2112', '#22252d', '#2c3328'];

const COPIES = 3;

export function FieldNotesSwipe({ items }: { items: WritingItem[] }) {
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0); // index into the full, tripled list
  const n = items.length;

  const cardStep = useCallback(() => {
    const el = track.current;
    const first = el?.children[0] as HTMLElement | undefined;
    const second = el?.children[1] as HTMLElement | undefined;
    if (!first || !second) return 0;
    return second.offsetLeft - first.offsetLeft;
  }, []);

  const scrollToIndex = useCallback(
    (i: number, smooth: boolean) => {
      const el = track.current;
      const card = el?.children[i] as HTMLElement | undefined;
      if (!el || !card) return;
      el.scrollTo({ left: card.offsetLeft - (el.clientWidth - card.offsetWidth) / 2, behavior: smooth ? 'smooth' : 'auto' });
    },
    [],
  );

  // Start on the first card of the middle copy.
  useEffect(() => {
    if (n < 2) return;
    scrollToIndex(n, false);
    setActive(n);
  }, [n, scrollToIndex]);

  useEffect(() => {
    const el = track.current;
    if (!el || n < 2) return;
    let settle: ReturnType<typeof setTimeout> | undefined;

    const nearest = () => {
      const step = cardStep();
      const first = el.children[0] as HTMLElement;
      if (!step || !first) return 0;
      const centre = el.scrollLeft + el.clientWidth / 2;
      const i = Math.round((centre - first.offsetLeft - first.offsetWidth / 2) / step);
      return Math.max(0, Math.min(n * COPIES - 1, i));
    };

    const recentre = () => {
      const i = nearest();
      // Out in the first or last copy: hop to the twin in the middle copy.
      if (i < n || i >= n * 2) {
        const twin = n + (((i % n) + n) % n);
        scrollToIndex(twin, false);
        setActive(twin);
      }
    };

    const onScroll = () => {
      setActive(nearest());
      clearTimeout(settle);
      settle = setTimeout(recentre, 140);
    };

    el.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      el.removeEventListener('scroll', onScroll);
      clearTimeout(settle);
    };
  }, [n, cardStep, scrollToIndex]);

  if (n === 0) return null;
  const loop = n > 1 ? Array.from({ length: COPIES }, () => items).flat() : items;
  const current = ((active % n) + n) % n;

  return (
    <div className="sm:hidden">
      <div
        ref={track}
        role="region"
        aria-roledescription="carousel"
        aria-label="Field Notes — swipe for more"
        className="-mx-6 flex w-screen snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain px-[11%] pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {loop.map((item, i) => {
          const copy = Math.floor(i / n);
          const on = i === active;
          return (
            <a
              data-vt
              key={`${copy}-${item.href}`}
              href={item.href}
              // Only the middle copy is reachable by keyboard and screen readers.
              tabIndex={copy === 1 || n === 1 ? undefined : -1}
              aria-hidden={copy === 1 || n === 1 ? undefined : true}
              style={{ backgroundColor: TONES[i % n % TONES.length] }}
              className={`relative isolate flex aspect-[3/4.4] w-[78%] shrink-0 snap-center flex-col justify-end overflow-hidden rounded-[1.75rem] p-4 text-white shadow-[0_10px_30px_-12px_rgba(0,0,0,0.45)] transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                on ? 'scale-100 opacity-100' : 'scale-[0.92] opacity-60'
              }`}
            >
              {item.cover && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={item.cover}
                  alt=""
                  loading="lazy"
                  draggable={false}
                  className="absolute inset-x-0 top-0 -z-20 h-[62%] w-full object-cover"
                />
              )}
              {/* The photo dissolves into the card's tone. */}
              <span
                aria-hidden="true"
                className="absolute inset-0 -z-10"
                style={{
                  background: `linear-gradient(180deg, transparent 18%, ${TONES[i % n % TONES.length]}d9 40%, ${TONES[i % n % TONES.length]} 54%)`,
                }}
              />

              <div className="flex items-start justify-between gap-3">
                <h3 className="line-clamp-2 font-rounded text-m-body font-semibold leading-snug [text-shadow:0_1px_12px_rgba(0,0,0,0.35)] [text-wrap:balance]">{item.title}</h3>
                <span className="shrink-0 rounded-full bg-black/35 px-2.5 py-1 font-rounded text-m-label font-semibold backdrop-blur-sm">
                  {item.minutes} min
                </span>
              </div>
              {item.description && (
                <p className="mt-2 line-clamp-2 font-rounded text-m-sub leading-[1.4] text-white/75">{item.description}</p>
              )}
              <div className="mt-3 flex flex-wrap gap-1.5">
                {[item.type, item.dateLabel].map((c) => (
                  <span key={c} className="rounded-full bg-white/15 px-2.5 py-1 font-rounded text-m-label font-medium text-white/90">
                    {c}
                  </span>
                ))}
              </div>
              <span className="mt-4 flex h-11 items-center justify-center rounded-full bg-white font-rounded text-m-sub font-semibold text-[#1c1410]">
                Read
              </span>
            </a>
          );
        })}
      </div>

      {n > 1 && (
        <div className="mt-4 flex items-center justify-center gap-1.5" aria-hidden="true">
          {items.map((item, i) => (
            <button
              key={item.href}
              type="button"
              tabIndex={-1}
              onClick={() => scrollToIndex(n + i, true)}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                i === current ? 'w-5 bg-highlight' : 'w-1.5 bg-parchment/25'
              }`}
            />
          ))}
        </div>
      )}
      <p className="sr-only" aria-live="polite">
        {`Card ${current + 1} of ${n}: ${items[current]?.title ?? ''}`}
      </p>
    </div>
  );
}
