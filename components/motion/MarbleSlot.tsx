'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';

// three.js (~150 KB gzipped) loads only where the marbles are shown.
const MarbleTable = dynamic(() => import('./MarbleTable'), { ssr: false });

const QUERY = '(min-width: 1280px)';
const MIN_MBPS = 5;

type NetInfo = { saveData?: boolean; effectiveType?: string; downlink?: number };

/**
 * Is the connection fast enough to be worth the download?
 * - Network Information API (Chromium): respect Data Saver, skip 2g/3g, and
 *   need an estimated downlink of at least MIN_MBPS.
 * - Elsewhere (Safari, Firefox): estimate throughput from how quickly this
 *   page's own HTML arrived (bytes over the response time). A cached or
 *   tiny response tells us nothing, so it counts as fast.
 */
function fastEnough(): boolean {
  const c = (navigator as Navigator & { connection?: NetInfo }).connection;
  if (c) {
    if (c.saveData) return false;
    if (c.effectiveType && c.effectiveType !== '4g') return false;
    return c.downlink === undefined || c.downlink >= MIN_MBPS;
  }
  const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  if (!nav || nav.transferSize < 20_000) return true;
  const ms = nav.responseEnd - nav.responseStart;
  if (ms <= 0) return true;
  const mbps = (nav.transferSize * 8) / ms / 1000;
  return mbps >= MIN_MBPS;
}

export function MarbleSlot() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const m = matchMedia(QUERY);
    let id = 0;
    const decide = () => {
      if (!m.matches) { setShow(false); return; }
      if (!fastEnough()) return;
      // Wait until the page is idle, so the marbles never compete with content.
      const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 600));
      id = idle(() => setShow(true), { timeout: 2500 }) as number;
    };
    decide();
    m.addEventListener('change', decide);
    return () => {
      m.removeEventListener('change', decide);
      (window.cancelIdleCallback ?? clearTimeout)(id);
    };
  }, []);

  if (!show) return null;
  return <MarbleTable className="absolute bottom-24 right-10 top-24 z-10 left-[max(800px,58%)]" />;
}
