import type { ReactNode } from 'react';

type SocialPostProps = {
  /** Link to the original post. */
  href: string;
  /** Display name, e.g. "Sam Altman". */
  author: string;
  /** Handle without the @, e.g. "sama". */
  handle?: string;
  /** Optional avatar URL; falls back to the author's initial. */
  avatar?: string;
  /** ISO date of the post, shown in the footer. */
  date?: string;
  /** Platform label in the footer; defaults from the link's host. */
  platform?: string;
  /** The post's text. Separate paragraphs with blank lines. */
  children: ReactNode;
};

function platformFor(href: string): string {
  try {
    const host = new URL(href).hostname.replace(/^www\./, '');
    if (host === 'x.com' || host === 'twitter.com') return 'X';
    if (host.endsWith('linkedin.com')) return 'LinkedIn';
    if (host.endsWith('threads.net') || host.endsWith('threads.com')) return 'Threads';
    if (host.endsWith('bsky.app')) return 'Bluesky';
    return host;
  } catch {
    return '';
  }
}

/**
 * An embedded social post (X, LinkedIn, Threads, Bluesky…), rendered as static
 * HTML in the same quiet card style as LinkCard: no third-party script, no
 * tracking, and the quoted words stay part of the page. The whole card links
 * to the original.
 */
export function SocialPost({ href, author, handle, avatar, date, platform, children }: SocialPostProps) {
  const label = platform ?? platformFor(href);
  const when = date
    ? new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
    : null;
  return (
    <figure className="my-8 sm:my-12">
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        className="group block rounded-lg border border-parchment/15 bg-[#fdfcf8] px-5 py-5 no-underline shadow-[0_1px_2px_rgba(60,50,30,0.06)] transition-colors duration-300 hover:border-highlight/60 hover:bg-[#fffefb] sm:px-6 dark:bg-[#232a33] dark:shadow-none dark:hover:bg-[#28303a]"
      >
        <span className="flex items-center gap-3">
          {avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatar} alt="" width={40} height={40} className="h-10 w-10 shrink-0 rounded-full object-cover" />
          ) : (
            <span
              aria-hidden="true"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-parchment/10 font-display text-lg text-parchment"
            >
              {author.charAt(0)}
            </span>
          )}
          <span className="min-w-0 flex-1 font-rounded leading-tight">
            <span className="block truncate text-base font-bold text-parchment">{author}</span>
            {handle && <span className="block truncate text-sm text-parchment-faint">@{handle}</span>}
          </span>
          <span
            aria-hidden="true"
            className="shrink-0 text-xl text-parchment-faint transition-transform duration-300 group-hover:translate-x-1 group-hover:text-highlight"
          >
            →
          </span>
        </span>
        <span className="mt-4 block space-y-3 font-body text-lg leading-relaxed text-parchment [&_p]:m-0 [&_p]:text-[length:inherit] [&_p]:leading-[inherit]">
          {children}
        </span>
        <span className="mt-4 block font-rounded text-sm text-parchment-faint">
          {[label && `View on ${label}`, when].filter(Boolean).join(' · ')}
        </span>
      </a>
    </figure>
  );
}
