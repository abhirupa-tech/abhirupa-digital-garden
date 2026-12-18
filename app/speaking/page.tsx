import type { Metadata } from "next";
import { site } from "@/lib/site";
import { splitTalks } from "@/lib/speaking";
import { Footer } from "@/components/Footer";
import { Reveal } from "@/components/motion/Reveal";
import { Agenda, InvitePanel, NextUp } from "@/components/speaking/TalkList";

const DESCRIPTION =
  "Talks by Abhirupa Mitra on agentic AI interfaces and frontend performance: recordings, slide decks and the code behind each session.";

export const metadata: Metadata = {
  title: "Speaking",
  description: DESCRIPTION,
  alternates: { canonical: "/speaking/" },
  openGraph: {
    type: "website",
    title: `Speaking · ${site.name}`,
    description: DESCRIPTION,
    url: `${site.url}/speaking/`,
    siteName: site.name,
    locale: site.locale,
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: `Speaking · ${site.name}`,
      },
    ],
  },
};

/**
 * Speaking index: the next talk as a quiet feature, then every session as a
 * numbered agenda row (upcoming soonest-first, then past newest-first). Each
 * row opens the talk's own page (/speaking/<id>/). Add a talk by adding an
 * entry to lib/speaking.ts.
 */
export default function SpeakingPage() {
  const { upcoming, past } = splitTalks();

  return (
    <>
      <main className="zone relative pt-28 pb-16 md:pt-36 md:pb-24">
        <span
          aria-hidden="true"
          className="label absolute left-1 top-44 hidden [writing-mode:vertical-rl] text-parchment-faint/70 lg:block"
        >
          Speaking · Talks, decks &amp; code
        </span>

        <div className="lg:pl-8">
          <Reveal as="header">
            <span className="label">Speaking</span>
            {/* Same heading treatment as the Writing page, so the two read as a pair. */}
            <h1 className="mt-4 font-display text-section font-medium leading-[1.05] text-parchment sm:whitespace-nowrap">
              From the page{" "}
              <em className="font-normal italic text-highlight">
                to the stage
              </em>
            </h1>
          </Reveal>

          {upcoming[0] && (
            <Reveal delay={0.08} className="mt-10 md:mt-12">
              <NextUp talk={upcoming[0]} />
            </Reveal>
          )}

          {upcoming.length + past.length > 1 && (
            <section className="mt-12 md:mt-16" aria-labelledby="sessions">
              <Reveal>
                <div className="flex items-baseline justify-between gap-4">
                  <h2
                    id="sessions"
                    className="font-display text-xl font-medium text-parchment md:text-2xl"
                  >
                    {upcoming.length > 1 ? "All sessions" : "Previous sessions"}
                  </h2>
                  <span className="font-rounded text-sm text-parchment-muted">
                    {upcoming.length - 1 + past.length} {upcoming.length - 1 + past.length === 1 ? "talk" : "talks"}
                  </span>
                </div>
              </Reveal>
              <Reveal delay={0.06} className="mt-4">
                {/* The next talk is featured above; later upcoming ones still list here. */}
                <Agenda upcoming={upcoming.slice(1)} past={past} />
              </Reveal>
            </section>
          )}

          <Reveal className="mt-10 md:mt-12">
            <InvitePanel />
          </Reveal>
        </div>
      </main>
      <Footer />
    </>
  );
}
