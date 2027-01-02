import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { site } from '@/lib/site';
import { TopNav } from '@/components/TopNav';
import { MotionInit } from '@/components/motion/MotionInit';
import './globals.css';

// 4-level serif hierarchy loaded as CSS variables (see tailwind.config.ts).
// Self-hosted from app/fonts (Fontsource builds, SIL OFL) rather than
// next/font/google: fetching Google Fonts at build time intermittently failed
// CI deploys with "module not found" on the generated font CSS.
// Display serif for headings and titles. Variable font: weight plus the
// optical-size (opsz) and softness (SOFT) axes, so large headlines and small
// card titles each get the right drawing.
const fraunces = localFont({
  src: [
    { path: './fonts/fraunces-latin-full-normal.woff2', weight: '100 900', style: 'normal' },
    { path: './fonts/fraunces-latin-full-italic.woff2', weight: '100 900', style: 'italic' },
  ],
  variable: '--font-fraunces',
  display: 'swap',
});

const cormorant = localFont({
  src: './fonts/cormorant-garamond-latin-wght-normal.woff2',
  weight: '300 700',
  variable: '--font-cormorant',
  display: 'swap',
});

const garamond = localFont({
  src: './fonts/eb-garamond-latin-wght-normal.woff2',
  weight: '400 800',
  variable: '--font-garamond',
  display: 'swap',
});

// Simple rounded sans — used thin (300) for the section subtext.
const quicksand = localFont({
  src: './fonts/quicksand-latin-wght-normal.woff2',
  weight: '300 700',
  variable: '--font-quicksand',
  display: 'swap',
});

// Sturdy, warm display serif for in-body subheadings (h2/h3) in posts.
// Single weight; its heavy strokes read as bold.
const youngSerif = localFont({
  src: './fonts/young-serif-latin-400-normal.woff2',
  weight: '400',
  variable: '--font-young-serif',
  display: 'swap',
});

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f2ede2' },
    { media: '(prefers-color-scheme: dark)', color: '#1a1a1a' },
  ],
  colorScheme: 'light dark',
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: `${site.name} — Agentic AI Interfaces & Frontend for AI`,
    template: `%s · ${site.name}`,
  },
  description: site.description,
  authors: [{ name: site.name, url: site.url }],
  creator: site.name,
  publisher: site.name,
  applicationName: site.name,
  category: 'technology',
  // The RSS <link> lives in <head> below rather than here: a page's own
  // `alternates` (set for its canonical URL) replaces this object wholesale,
  // which dropped the feed link from every page but the homepage.
  alternates: { canonical: '/' },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
  openGraph: {
    type: 'profile',
    firstName: 'Abhirupa',
    lastName: 'Mitra',
    title: `${site.name} — Agentic AI Interfaces & Frontend for AI`,
    description: site.description,
    url: site.url,
    siteName: site.name,
    locale: site.locale,
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: `${site.name} — ${site.role}, designing agentic AI interfaces`,
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: `${site.name} — Agentic AI Interfaces & Frontend for AI`,
    description: site.description,
    images: ['/og-image.png'],
  },
  // Search-engine ownership verification. The tokens come from Google Search
  // Console and Bing Webmaster Tools; set them as repository variables so
  // adding them is a settings change rather than a commit (and so the values
  // aren't in git). Each key is omitted entirely when its variable is unset —
  // an empty `<meta content="">` reads as a failed verification rather than an
  // absent one, so a blank is worse than nothing.
  verification: {
    ...(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
      ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION }
      : {}),
    ...(process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION
      ? { other: { 'msvalidate.01': process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION } }
      : {}),
  },
};

/**
 * macOS renders the same CSS pixel sizes visibly smaller/thinner than
 * Windows does (different font hinting/antialiasing, not an actual size
 * difference) — the classic "my site looks smaller on my Mac" report.
 * There's no CSS media feature for OS, so this detects it in a blocking
 * inline script (before first paint, so no flash of the wrong size) and
 * flags <html data-platform="mac">; globals.css nudges the root font-size
 * up slightly for that case so the two platforms read as the same size.
 */
/**
 * Sets the initial theme before first paint so there's no flash of the wrong
 * palette. Prefers an explicit saved choice; otherwise follows the OS / browser
 * `prefers-color-scheme`. Runs synchronously in <head>, ahead of any render.
 */
function ThemeInit() {
  const script = `(function(){try{
    var saved = localStorage.getItem('theme');
    var dark = saved ? saved === 'dark'
      : window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    var r = document.documentElement;
    if (dark) r.classList.add('dark');
    r.style.colorScheme = dark ? 'dark' : 'light';
  }catch(e){}})();`;
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}

function PlatformFontFix() {
  const script = `(function(){try{
    var ua = navigator.userAgent || '';
    var isMac = /Macintosh/.test(ua) && (navigator.maxTouchPoints || 0) <= 1;
    if (isMac) document.documentElement.setAttribute('data-platform', 'mac');
  }catch(e){}})();`;
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}

/**
 * Structured data: Person + WebSite + ProfilePage. This is what lets search
 * engines understand *who* Abhirupa is and connect the target queries to her.
 */
function StructuredData() {
  const person = {
    '@type': 'Person',
    '@id': `${site.url}/#person`,
    name: site.name,
    givenName: 'Abhirupa',
    familyName: 'Mitra',
    url: site.url,
    email: site.email,
    jobTitle: 'Senior Frontend Engineer',
    description: site.description,
    worksFor: {
      '@type': 'Organization',
      name: 'Slack',
      url: 'https://slack.com',
    },
    knowsAbout: [
      'Agentic UI',
      'Agentic AI interfaces',
      'Frontend for AI',
      'Human-AI interaction',
      'UI/UX research',
      'Design thinking',
      'Frontend engineering',
      'Women in technology',
    ],
    sameAs: [site.social.linkedin, site.social.medium, site.social.github],
  };

  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      person,
      {
        '@type': 'WebSite',
        '@id': `${site.url}/#website`,
        url: site.url,
        // The concise site name Google shows in results (the domain is used as
        // a fallback when this is missing or reads as a long descriptive title).
        // Keep it identical to og:site_name and application-name on every page:
        // Google only adopts a site name when these signals agree, and falls
        // back to the bare domain when they don't.
        name: site.name,
        alternateName: [site.shortName, 'abhirupamitra.com'],
        description: site.description,
        publisher: { '@id': `${site.url}/#person` },
        inLanguage: 'en-US',
      },
      {
        '@type': 'ProfilePage',
        '@id': `${site.url}/#profilepage`,
        url: site.url,
        name: `${site.name} — Agentic AI Interfaces & Frontend for AI`,
        // Google's Profile Page rich result requires `mainEntity` to identify
        // the person the page is about; `about` is kept as a valid alias.
        mainEntity: { '@id': `${site.url}/#person` },
        about: { '@id': `${site.url}/#person` },
        isPartOf: { '@id': `${site.url}/#website` },
        inLanguage: 'en-US',
      },
    ],
  };

  return (
    <script
      type="application/ld+json"
      // Structured data is trusted, static content generated at build time.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(graph) }}
    />
  );
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      // PlatformFontFix sets data-platform on <html> in a blocking pre-hydration
      // script, so the server markup intentionally differs from the first client
      // render. Suppress the (one-level-deep) attribute mismatch warning here.
      suppressHydrationWarning
      className={`${fraunces.variable} ${cormorant.variable} ${garamond.variable} ${quicksand.variable} ${youngSerif.variable}`}
    >
      <head>
        <ThemeInit />
        <PlatformFontFix />
        <MotionInit />
        <StructuredData />
        <link rel="alternate" type="application/rss+xml" title={site.name} href="/feed.xml" />
        {/* Without JavaScript the fade-in animations never run, so show
            anything the server rendered at opacity 0. */}
        <noscript>
          <style>{`[style*="opacity:0"]{opacity:1!important;transform:none!important}`}</style>
        </noscript>
      </head>
      <body>
        <TopNav />
        {children}
      </body>
    </html>
  );
}
