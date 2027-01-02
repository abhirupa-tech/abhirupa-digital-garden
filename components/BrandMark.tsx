import { useId } from 'react';

/**
 * The site's nine-dot mark (same as the favicon), drawn as SVG so the dark
 * dots follow the text colour and stay visible in dark mode.
 */
export function BrandMark({ className = '' }: { className?: string }) {
  const g = `bm-${useId().replace(/:/g, '')}`;
  // s = solid ink, g = ink-to-rust gradient, o = rust, m = grey
  const dots = ['s', 'g', 's', 'g', 'o', 'g', 'g', 'm', 'g'];
  return (
    <svg viewBox="0 0 30 30" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={g} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.15" stopColor="currentColor" />
          <stop offset="1" stopColor="#c0591f" />
        </linearGradient>
      </defs>
      {dots.map((d, i) => (
        <circle
          key={i}
          cx={5 + (i % 3) * 10}
          cy={5 + Math.floor(i / 3) * 10}
          r={4}
          fill={d === 's' ? 'currentColor' : d === 'g' ? `url(#${g})` : d === 'o' ? '#e15e12' : '#c4c4c4'}
        />
      ))}
    </svg>
  );
}
