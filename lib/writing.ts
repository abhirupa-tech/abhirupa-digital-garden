import { zoneById } from '@/lib/data';
import { typeSlug, type ContentEntry } from '@/lib/content';
import { formatDate, readingTime, tagSlug } from '@/lib/format';
import { cloudinaryUrl } from '@/lib/cloudinary';

/** One piece as the Writing cards need it: plain, serialisable fields only. */
export type WritingItem = {
  href: string;
  title: string;
  description: string;
  type: string;
  typeSlug: string;
  date: string;
  dateLabel: string;
  year: string;
  minutes: number;
  section: string;
  /** Topic slugs, for filtering. */
  tags: string[];
  /** Topic display names, for the card. */
  tagNames: string[];
  /** Ready-to-use cover URL, or '' when the piece has none. */
  cover: string;
  coverAlt: string;
};

/** Map a content entry to the card shape used by the Writing index and BlockCardMobile. */
export function toWritingItem(e: ContentEntry): WritingItem {
  return {
    href: `/${e.section}/${e.slug}/`,
    title: e.title,
    description: e.description,
    type: e.type,
    typeSlug: typeSlug(e.type),
    date: e.date,
    dateLabel: formatDate(e.date),
    year: e.date.slice(0, 4),
    minutes: readingTime(e.body),
    section: zoneById[e.section]?.kicker ?? e.section,
    tags: e.tags.map(tagSlug),
    tagNames: e.tags,
    cover: e.cover ? cloudinaryUrl(e.cover, { width: 800 }) : '',
    coverAlt: e.coverAlt || e.title,
  };
}
