import type { CSSProperties } from 'react';
import examsHeroAnimation from '../../images/illustrations/exams-animate (1).svg';

export type IllustrationName =
  | 'exams'
  | 'exams-rafiki'
  | 'data-extraction'
  | 'data-extraction-once'
  | 'choose'
  | 'choose-animate'
  | 'online-test'
  | 'online-test-bro'
  | 'text-files'
  | 'confident-presenter'
  | 'peek-inside'
  | 'turn-back-time'
  | 'missing-piece'
  | 'connection-failed';

interface IllustrationAsset {
  src: string;
  staticSrc?: string;
  width: number;
  height: number;
}

const ASSETS: Record<IllustrationName, IllustrationAsset> = {
  exams: {
    src: examsHeroAnimation,
    staticSrc: '/illustrations/exams-static.svg',
    width: 500,
    height: 500,
  },
  'exams-rafiki': {
    src: '/illustrations/Exams-rafiki.svg',
    width: 500,
    height: 500,
  },
  'data-extraction': {
    src: '/illustrations/data-extraction-loop.svg',
    staticSrc: '/illustrations/data-extraction-static.svg',
    width: 750,
    height: 500,
  },
  'data-extraction-once': {
    src: '/illustrations/data-extraction-animate.svg',
    staticSrc: '/illustrations/data-extraction-static.svg',
    width: 750,
    height: 500,
  },
  choose: {
    src: '/illustrations/choose-static.svg',
    width: 500,
    height: 500,
  },
  'choose-animate': {
    src: '/illustrations/choose-animate.svg',
    staticSrc: '/illustrations/choose-static.svg',
    width: 500,
    height: 500,
  },
  'online-test': {
    src: '/illustrations/online-test-animate.svg',
    staticSrc: '/illustrations/online-test-static.svg',
    width: 500,
    height: 500,
  },
  'online-test-bro': {
    src: '/illustrations/Online%20test-bro.svg',
    width: 500,
    height: 500,
  },
  'text-files': {
    src: '/illustrations/undraw_text-files_g2m6.svg',
    width: 960,
    height: 578,
  },
  'confident-presenter': {
    src: '/illustrations/undraw_confident-presenter_zya3.svg',
    width: 960,
    height: 780,
  },
  'peek-inside': {
    src: '/illustrations/undraw_peek-inside_ivxp.svg',
    width: 534,
    height: 800,
  },
  'turn-back-time': {
    src: '/illustrations/undraw_turn-back-time_rspn.svg',
    width: 953,
    height: 800,
  },
  'missing-piece': {
    src: '/illustrations/undraw_missing-piece_ji4z.svg',
    width: 960,
    height: 721,
  },
  'connection-failed': {
    src: '/illustrations/undraw_connection-failed_obln.svg',
    width: 960,
    height: 775,
  },
};

interface IllustrationProps {
  name: IllustrationName;
  staticOnly?: boolean;
  hideOnMobile?: boolean;
  maxWidthDesktop?: number;
  maxWidthMobile?: number;
  className?: string;
}

/**
 * Renders a decorative SVG illustration with reserved dimensions,
 * reduced-motion static fallback, and responsive max-width constraints.
 */
export function Illustration({
  name,
  staticOnly = false,
  hideOnMobile = false,
  maxWidthDesktop = 360,
  maxWidthMobile = 240,
  className = '',
}: IllustrationProps) {
  const asset = ASSETS[name];
  const resolvedSrc = staticOnly && asset.staticSrc ? asset.staticSrc : asset.src;
  const hasReducedMotionFallback = Boolean(!staticOnly && asset.staticSrc);

  const style = {
    '--illus-max-desktop': `${maxWidthDesktop}px`,
    '--illus-max-mobile': `${maxWidthMobile}px`,
  } as CSSProperties;

  return (
    <picture
      className={[
        'bnb-illustration',
        hideOnMobile ? 'bnb-illustration-hide-mobile' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      style={style}
      aria-hidden="true"
    >
      {hasReducedMotionFallback && asset.staticSrc ? (
        <source media="(prefers-reduced-motion: reduce)" srcSet={asset.staticSrc} />
      ) : null}
      <img
        src={resolvedSrc}
        alt=""
        width={asset.width}
        height={asset.height}
        decoding="async"
        loading="eager"
        className="bnb-illustration-img"
        style={{ aspectRatio: `${asset.width} / ${asset.height}` }}
      />
    </picture>
  );
}
