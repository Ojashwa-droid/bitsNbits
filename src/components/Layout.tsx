import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { useNavigationType } from 'react-router-dom';
import { PAGE_TRANSITION_VARIANTS } from '../motion/config';
import { completePageEnter, completePageExit, usePageMotionPhase } from './PageTransition';
import { SiteFooter } from './SiteFooter';
import { TopBar } from './TopBar';

interface LayoutProps {
  children: ReactNode;
  homeMode?: boolean;
  hideNav?: boolean;
  minimalFooter?: boolean;
  footerText?: string;
  footerLinks?: Array<{ label: string; to: string }>;
  onNavigate?: (to: string, e: React.MouseEvent<HTMLAnchorElement>) => void;
}

export function Layout({
  children,
  homeMode = false,
  hideNav = false,
  minimalFooter = false,
  footerText,
  footerLinks,
  onNavigate,
}: LayoutProps) {
  const navigationType = useNavigationType();
  const pageMotionPhase = usePageMotionPhase();

  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <TopBar hideNav={hideNav} onNavigate={onNavigate} />
      <motion.main
        id="main-content"
        className={homeMode ? 'page-main home-main' : 'page-main'}
        initial={pageMotionPhase === 'enter' || navigationType === 'POP' ? 'hidden' : false}
        animate={pageMotionPhase === 'exit' ? 'exit' : 'visible'}
        variants={PAGE_TRANSITION_VARIANTS}
        onAnimationComplete={(definition) => {
          if (definition === 'exit') completePageExit();
          if (definition === 'visible') completePageEnter();
        }}
      >
        {children}
      </motion.main>
      <SiteFooter minimal={minimalFooter} onNavigate={onNavigate} />

    </>
  );
}
