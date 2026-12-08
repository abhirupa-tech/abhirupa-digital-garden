import type { ContentEntry } from '@/lib/content';
import { toWritingItem } from '@/lib/writing';
import { RelatedPosts } from './RelatedPosts';

/**
 * The end-of-article block:
 *  1. "If you liked this…" — three related pieces as cover cards, spreading
 *     link equity across the site and keeping readers in the garden.
 *  2. A Medium attribution note, when the piece was first published there.
 */
export function ArticleFooter({
  entry,
  related,
}: {
  entry: ContentEntry;
  related: ContentEntry[];
}) {
  return (
    <footer className="zone-article mt-12 sm:mt-16">
      <RelatedPosts entries={related} items={related.map(toWritingItem)} />

      {entry.medium && (
        <p className="label mb-8 text-parchment-faint sm:mb-14">
          Originally published on{' '}
          <a
            href={entry.medium}
            rel="noopener noreferrer"
            target="_blank"
            className="text-sand underline decoration-sand/40 underline-offset-4 hover:text-highlight"
          >
            Medium
          </a>
          .
        </p>
      )}
    </footer>
  );
}
