/** Privacy-friendly YouTube embed (youtube-nocookie), 16:9, lazy-loaded. */
export function Video({ id, title, caption }: { id: string; title: string; caption?: string }) {
  return (
    <figure className="my-8 sm:my-10">
      <div className="relative aspect-video overflow-hidden rounded-xl bg-black/5 dark:bg-white/5">
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${id}`}
          title={title}
          loading="lazy"
          allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
          className="absolute inset-0 h-full w-full border-0"
        />
      </div>
      {caption && <figcaption className="mt-3 text-m-label text-secondary-text sm:text-sm">{caption}</figcaption>}
    </figure>
  );
}
