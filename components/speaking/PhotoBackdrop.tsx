/**
 * The conference photo behind a dark card: a warm scrim that is solid behind
 * the text on the left and thinner on the right (lighter in the light theme,
 * so more of the photo shows), a bottom fade, and a low
 * rust glow. Text on top is light (#fbf6f0 / white) in both themes and stays
 * well above 7:1 against the scrim. Put it inside a `relative isolate
 * overflow-hidden` parent with `group` for the hover zoom.
 */
export function PhotoBackdrop({
  watermark,
  src,
  position,
}: {
  watermark?: string;
  src?: string;
  position?: string;
}) {
  const own = Boolean(src);
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src || "/speaking/conference.jpg"}
        alt=""
        style={position ? { objectPosition: position } : undefined}
        className={`absolute inset-0 -z-20 h-full w-full object-cover ${own ? "" : "grayscale-[35%]"} transition-transform duration-[1.6s] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105`}
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-gradient-to-r from-[#140d09]/80 via-[#140d09]/60 to-[#140d09]/15 dark:from-[#140d09] dark:via-[#140d09]/90 dark:to-[#140d09]/55"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-gradient-to-t from-[#140d09]/70 via-transparent dark:from-[#140d09]/90 to-transparent"
      />
      <div
        aria-hidden="true"
        className="absolute -bottom-32 -left-24 -z-10 h-80 w-80 rounded-full bg-[#d1480f]/30 blur-3xl"
      />
      {watermark && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-5 -right-3 -z-10 hidden select-none whitespace-nowrap font-display text-[7.5rem] font-semibold uppercase leading-none tracking-[-0.03em] text-white/[0.07] lg:block"
        >
          {watermark}
        </span>
      )}
      {!own && (
        <span className="sr-only">
          Background photo by Kevin Gonzalez on Unsplash
        </span>
      )}
    </>
  );
}

/** The rust "Next up" / "Upcoming" pill used on the dark photo cards. */
export function LivePill({ children }: { children: string }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-[#a83a12] px-3 py-1">
      <span className="relative flex h-1.5 w-1.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white/70 motion-reduce:animate-none" />
        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-white" />
      </span>
      <span className="font-rounded text-m-label sm:text-[0.7rem] font-bold uppercase tracking-[0.16em] text-white">
        {children}
      </span>
    </span>
  );
}
