import type { WritingItem } from '@/lib/writing';
import { Reveal } from './motion/Reveal';
import { BlockCardMobile } from './writing/BlockCardMobile';

/**
 * End-of-article cross-link: three related pieces in the same card as the
 * Writing page (BlockCardMobile: cover, then date · type, title, summary and
 * read time). One column on phones, three across from sm.
 */
export function RelatedPosts({ items }: { items: WritingItem[] }) {
  if (items.length === 0) return null;

  return (
    <section aria-labelledby="related-heading" className="mb-10 sm:mb-16">
      <h2 id="related-heading" className="font-display text-2xl leading-tight text-parchment md:text-3xl">
        If you liked this, you&rsquo;ll like these
      </h2>
      <p className="label mt-2 text-parchment-muted">More essays, guides and playbooks</p>

      <ul className="mt-6 grid items-start gap-4 sm:mt-7 sm:grid-cols-3">
        {items.map((item, i) => (
          <Reveal as="li" key={item.href} delay={0.08 * i}>
            <BlockCardMobile item={item} />
          </Reveal>
        ))}
      </ul>
    </section>
  );
}
