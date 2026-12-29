export const MOTION_DURATIONS = {
  fast: 0.15,
  pageExit: 0.1,
  pageEnter: 0.15,
  pageTotal: 0.25,
  questionExit: 0.1,
  questionEnter: 0.15,
  disclosureOpen: 0.18,
  disclosureClose: 0.12,
  instant: 0,
} as const;

export const MOTION_EASING = {
  enter: 'easeOut',
  exit: 'easeIn',
} as const;

export const MOTION_DEFAULT_TRANSITION = {
  duration: MOTION_DURATIONS.fast,
  ease: MOTION_EASING.enter,
} as const;

export const PAGE_TRANSITION_VARIANTS = {
  hidden: { opacity: 0, y: 8 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: MOTION_DURATIONS.pageEnter, ease: MOTION_EASING.enter },
  },
  exit: {
    opacity: 0,
    transition: { duration: MOTION_DURATIONS.pageExit, ease: MOTION_EASING.exit },
  },
} as const;

export const QUESTION_TRANSITION_VARIANTS = {
  hidden: { opacity: 0, y: 8 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: MOTION_DURATIONS.questionEnter, ease: MOTION_EASING.enter },
  },
  exit: {
    opacity: 0,
    transition: { duration: MOTION_DURATIONS.questionExit, ease: MOTION_EASING.exit },
  },
} as const;

export const DISCLOSURE_TRANSITION_VARIANTS = {
  closed: {
    opacity: 0,
    height: 0,
    transition: { duration: MOTION_DURATIONS.disclosureClose, ease: MOTION_EASING.exit },
  },
  open: {
    opacity: 1,
    height: 'auto',
    transition: { duration: MOTION_DURATIONS.disclosureOpen, ease: MOTION_EASING.enter },
  },
} as const;

export const DISCLOSURE_INSTANT_VARIANTS = {
  closed: { opacity: 0, height: 0, transition: { duration: MOTION_DURATIONS.instant } },
  open: { opacity: 1, height: 'auto', transition: { duration: MOTION_DURATIONS.instant } },
} as const;
