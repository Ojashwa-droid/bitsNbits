import { AnimatePresence, motion, useIsPresent, useReducedMotion } from 'motion/react';
import type { ReactNode } from 'react';
import { DISCLOSURE_INSTANT_VARIANTS, DISCLOSURE_TRANSITION_VARIANTS } from '../motion/config';

function DisclosureContent({ children }: { children: ReactNode }) {
  const present = useIsPresent();
  const reducedMotion = useReducedMotion();
  return (
    <motion.div
      className="selection-disclosure"
      inert={!present}
      initial="closed"
      animate="open"
      exit="closed"
      variants={reducedMotion ? DISCLOSURE_INSTANT_VARIANTS : DISCLOSURE_TRANSITION_VARIANTS}
    >
      {children}
    </motion.div>
  );
}

export function SelectionDisclosure({ open, selectionKey = 'selection', children }: {
  open: boolean;
  selectionKey?: string;
  children: ReactNode;
}) {
  return (
    <AnimatePresence initial={false} mode="wait">
      {open && <DisclosureContent key={selectionKey}>{children}</DisclosureContent>}
    </AnimatePresence>
  );
}
