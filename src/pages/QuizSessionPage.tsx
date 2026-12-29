import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import type { Driver } from 'driver.js';
import {
  advanceQuiz,
  finishQuiz,
  getActiveQuiz,
  reportQuestion,
  saveQuestionElapsedSync,
  saveQuizPosition,
  saveQuizPositionSync,
  skipQuestion,
  submitAnswer,
} from '../api';
import { getUrlStateOverride } from '../api/client';
import { Dialog } from '../components/Dialog';
import { Layout } from '../components/Layout';
import { usePageNavigate } from '../components/PageTransition';
import { QuestionCard } from '../components/QuestionCard';
import { RichText } from '../components/RichText';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import type { GradedResult, Question, QuestionReport, QuizSession } from '../types';
import { formatDuration, shuffleIndexes, toDisplayLetters } from '../utils/format';
import { formatMark, formatQuestionMark, marksForQuestion } from '../utils/quizScore';
import { MOTION_DURATIONS, QUESTION_TRANSITION_VARIANTS } from '../motion/config';

const QUIZ_TOUR_CHOICE_KEY = 'bitsnbits_quiz_tour_choice_v1';
type QuizTourStage = 'transition' | 'prompt' | 'tour' | 'closed';
const QUIZ_TOUR_STEPS = [
  { anchor: 'question-type', title: 'Question type and marks', copy: 'This row tells you whether to choose one answer or select all that apply, and shows the marks for this question.' },
  { anchor: 'timer', title: 'Per-question timer', copy: 'The timer counts up for each question. It changes to Over time at your selected limit, but never submits or locks the question.' },
  { anchor: 'tools', title: 'Report and full screen', copy: 'Report a question if something looks wrong, or use Full screen to focus on the question.' },
  { anchor: 'actions', title: 'Previous, Skip and Submit', copy: 'Use Previous to return, Skip to move on without an answer, or Submit answer to check your response.' },
] as const;

function hasQuizTourChoice(): boolean {
  try {
    return window.localStorage.getItem(QUIZ_TOUR_CHOICE_KEY) !== null;
  } catch {
    return false;
  }
}

function saveQuizTourChoice(choice: 'skipped' | 'completed') {
  try {
    window.localStorage.setItem(QUIZ_TOUR_CHOICE_KEY, choice);
  } catch {
    /* Keep the tour usable when storage is unavailable. */
  }
}

export function QuizSessionPage() {
  useDocumentTitle('Quiz | bitsNbits');
  const navigate = usePageNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [session, setSession] = useState<QuizSession | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [reportedMap, setReportedMap] = useState<Record<string, QuestionReport>>({});

  const [displayOrder, setDisplayOrder] = useState<number[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [graded, setGraded] = useState<GradedResult | null>(null);
  const [inlineError, setInlineError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportStatus, setReportStatus] = useState('');
  const [savingReport, setSavingReport] = useState(false);

  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [timerPaused, setTimerPaused] = useState(false);
  const [tourStage, setTourStage] = useState<QuizTourStage>(() => {
    const initialParams = new URLSearchParams(window.location.search);
    if (initialParams.get('transition')?.startsWith('quiz-start-')) return 'transition';
    if (initialParams.get('tour') === '1') return 'tour';
    return hasQuizTourChoice() ? 'closed' : 'prompt';
  });
  const [flashingQuestionId, setFlashingQuestionId] = useState<string | null>(null);
  const [visibleQuestionId, setVisibleQuestionId] = useState<string | null>(null);
  const [questionNavigationLocked, setQuestionNavigationLocked] = useState(false);
  const questionNavigationLockRef = useRef(false);
  const flashedQuestionIdsRef = useRef(new Set<string>());
  const elapsedSecondsRef = useRef(0);
  const driverRef = useRef<Driver | null>(null);
  const tourChoiceRecordedRef = useRef(false);
  const [saveNotice, setSaveNotice] = useState('');
  const [tryAgainLocal, setTryAgainLocal] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [exitDialogOpen, setExitDialogOpen] = useState(false);
  const exitDialogPreviousPauseRef = useRef(false);
  const openExitDialogRef = useRef<(target: string, fromPopstate?: boolean) => void>(() => {});
  const [pendingTarget, setPendingTarget] = useState('/');
  const [exitFromPopstate, setExitFromPopstate] = useState(false);
  const [leavingQuiz, setLeavingQuiz] = useState(false);

  const allowNavRef = useRef(false);
  const sessionRef = useRef<QuizSession | null>(null);
  const optionInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const nextBtnRef = useRef<HTMLButtonElement | null>(null);
  const reportInputRef = useRef<HTMLTextAreaElement | null>(null);

  sessionRef.current = session;

  const syncQuestionState = useCallback((sess: QuizSession, qs: Question[]) => {
    const q = qs[sess.currentIndex];
    if (!q) return;
    setDisplayOrder(shuffleIndexes(q.options.length));
    setInlineError('');
    setReportOpen(false);
    setReportReason('');
    setReportStatus('');
    setSaveNotice('');
    setTryAgainLocal(false);
    setTimerPaused(false);
    const existing = sess.answers[q.id];
    setElapsedSeconds(Math.max(0, existing?.elapsedSeconds ?? sess.questionElapsedSeconds?.[q.id] ?? 0));
    if (existing && existing.submitted && !existing.skipped) {
      const sel = (existing.selected || []).slice();
      setSelected(sel);
      setGraded({
        questionId: q.id,
        selected: sel,
        correctIndexes: q.correct.slice(),
        isCorrect: Boolean(existing.correct),
        explanation: q.explanation,
        sourceHint: q.sourceHint,
      });
    } else {
      setSelected([]);
      setGraded(null);
    }
  }, []);

  const stateParam = searchParams.get('state') || '';

  const init = useCallback(async () => {
    setLoading(true);
    setError(null);
    allowNavRef.current = false;
    try {
      const data = await getActiveQuiz();
      if (!data) {
        setSession(null);
        setQuestions([]);
        return;
      }
      setSession(data.session);
      setQuestions(data.questions);
      setReportedMap(data.reportedMap || {});
      syncQuestionState(data.session, data.questions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong while resuming your quiz.');
    } finally {
      setLoading(false);
    }
  }, [syncQuestionState]);

  useEffect(() => {
    init();
  }, [init, stateParam]);

  useLayoutEffect(() => {
    if (new URLSearchParams(window.location.search).get('transition')?.startsWith('quiz-start-')) {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    }
  }, []);

  useEffect(() => {
    if (tourStage !== 'transition') return;
    const params = new URLSearchParams(window.location.search);
    const transition = params.get('transition');
    const completeTransition = () => {
      params.delete('transition');
      setSearchParams(params, { replace: true });
      setTourStage(params.get('tour') === '1' ? 'tour' : hasQuizTourChoice() ? 'closed' : 'prompt');
    };
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      completeTransition();
      return;
    }
    const timeout = window.setTimeout(completeTransition, MOTION_DURATIONS.pageEnter * 1000);
    return () => window.clearTimeout(timeout);
  }, [tourStage, setSearchParams]);

  useEffect(() => {
    if (tourStage !== 'closed' || searchParams.get('tour') !== '1') return;
    const next = new URLSearchParams(searchParams);
    next.delete('tour');
    setSearchParams(next, { replace: true });
  }, [tourStage, searchParams, setSearchParams]);

  const handleRetry = () => {
    if (getUrlStateOverride() === 'error') {
      const next = new URLSearchParams(searchParams);
      next.delete('state');
      setSearchParams(next, { replace: true });
      return;
    }
    init();
  };

  const hasActiveQuiz = Boolean(session && questions.length > 0 && !allowNavRef.current);
  const currentQuestion = session ? questions[session.currentIndex] || null : null;
  elapsedSecondsRef.current = elapsedSeconds;
  const isLast = session ? session.currentIndex >= questions.length - 1 : false;

  const timeLimit = session?.config.secondsPerQuestion ?? 90;
  const isOverTime = elapsedSeconds > timeLimit;

  const recordTourChoice = useCallback((choice: 'skipped' | 'completed') => {
    if (tourChoiceRecordedRef.current) return;
    tourChoiceRecordedRef.current = true;
    saveQuizTourChoice(choice);
    driverRef.current?.destroy();
    setTourStage('closed');
  }, []);

  useEffect(() => {
    if (tourStage !== 'tour' || loading || !currentQuestion || visibleQuestionId !== currentQuestion.id) return;

    tourChoiceRecordedRef.current = false;
    let cancelled = false;
    let tour: Driver | null = null;
    let themeObserver: MutationObserver | null = null;

    void Promise.all([import('driver.js'), import('driver.js/dist/driver.css')]).then(([driverModule]) => {
      if (cancelled) return;
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const tourRadius = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--quiz-tour-radius')) || 12;
      const activeTour = driverModule.driver({
      animate: !reduceMotion,
      duration: 360,
      stageRadius: tourRadius,
      stagePadding: 12,
      smoothScroll: !reduceMotion,
      scrollIntoView: { block: 'center', inline: 'nearest' },
      overlayClickBehavior: 'none',
      disableActiveInteraction: 'clicks',
      allowScroll: true,
      allowClose: true,
      showButtons: [],
      showProgress: true,
      progressText: '{{current}} of {{total}}',
      popoverClass: 'bitsnbits-driver-popover',
      steps: QUIZ_TOUR_STEPS.map((step, index) => ({
        element: `[data-quiz-tour="${step.anchor}"]`,
        disableActiveInteraction: 'clicks',
        popover: {
          title: step.title,
          description: step.copy,
          side: 'bottom',
          align: 'center',
          showButtons: [],
          showProgress: true,
          progressText: '{{current}} of {{total}}',
          onPopoverRender: (popover, options) => {
            const controls = document.createElement('div');
            controls.className = 'bitsnbits-tour-controls';
            const addButton = (label: string, kind: 'primary' | 'secondary' | 'ghost', action: () => void) => {
              const button = document.createElement('button');
              button.type = 'button';
              button.className = `btn btn-${kind} btn-sm`;
              button.textContent = label;
              button.addEventListener('click', action);
              controls.append(button);
            };

            if (index === QUIZ_TOUR_STEPS.length - 1) {
              addButton('Replay tour', 'secondary', () => options.driver.drive(0));
              addButton('Done', 'primary', () => recordTourChoice('completed'));
            } else {
              addButton('Skip tour', 'ghost', () => recordTourChoice('skipped'));
              if (index > 0) addButton('Previous', 'secondary', () => options.driver.movePrevious());
              addButton('Next', 'primary', () => options.driver.moveNext());
            }

            popover.footer.replaceChildren(popover.progress, controls);
          },
        },
      })),
      onDestroyed: (_element, _step, options) => {
        if (tourChoiceRecordedRef.current) return;
        const choice = options.reason === 'done' ? 'completed' : 'skipped';
        tourChoiceRecordedRef.current = true;
        saveQuizTourChoice(choice);
        setTourStage('closed');
      },
      });

      tour = activeTour;
      driverRef.current = activeTour;
      activeTour.drive();
      themeObserver = new MutationObserver(() => window.requestAnimationFrame(() => activeTour.refresh()));
      themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }).catch(() => {
      if (!cancelled) recordTourChoice('skipped');
    });

    return () => {
      cancelled = true;
      themeObserver?.disconnect();
      if (tour?.isActive()) {
        tourChoiceRecordedRef.current = true;
        tour.destroy();
      }
      if (driverRef.current === tour) driverRef.current = null;
    };
  }, [tourStage, loading, currentQuestion?.id, visibleQuestionId, recordTourChoice]);

  // Each unanswered question counts up independently. Answered questions stay frozen.
  useEffect(() => {
    if (!session || !currentQuestion || visibleQuestionId !== currentQuestion.id || tourStage !== 'closed' || timerPaused || graded || session.answers[currentQuestion.id]?.submitted) return;
    const id = window.setInterval(() => setElapsedSeconds((value) => value + 1), 1000);
    return () => window.clearInterval(id);
  }, [session, currentQuestion?.id, session?.answers, visibleQuestionId, timerPaused, graded, tourStage]);

  useEffect(() => {
    if (!session || !currentQuestion || tourStage !== 'closed' || session.answers[currentQuestion.id]?.submitted) return;
    saveQuestionElapsedSync(currentQuestion.id, elapsedSeconds);
  }, [session?.id, currentQuestion?.id, session?.answers, elapsedSeconds, tourStage]);

  useEffect(() => {
    if (!currentQuestion || tourStage !== 'closed' || !isOverTime || flashedQuestionIdsRef.current.has(currentQuestion.id)) return;
    flashedQuestionIdsRef.current.add(currentQuestion.id);
    setFlashingQuestionId(currentQuestion.id);
    const timeout = window.setTimeout(() => setFlashingQuestionId((id) => id === currentQuestion.id ? null : id), 1400);
    return () => window.clearTimeout(timeout);
  }, [currentQuestion?.id, tourStage, isOverTime]);

  // Save position on page unload / tab close
  useEffect(() => {
    const saveOnUnload = () => {
      if (sessionRef.current && !allowNavRef.current) {
        const activeId = sessionRef.current.questionIds[sessionRef.current.currentIndex];
        if (activeId && !sessionRef.current.answers[activeId]?.submitted) {
          saveQuestionElapsedSync(activeId, elapsedSecondsRef.current);
        }
        saveQuizPositionSync(sessionRef.current.currentIndex);
      }
    };
    window.addEventListener('pagehide', saveOnUnload);
    window.addEventListener('beforeunload', saveOnUnload);
    return () => {
      window.removeEventListener('pagehide', saveOnUnload);
      window.removeEventListener('beforeunload', saveOnUnload);
    };
  }, []);

  // Browser Back-button guard while quiz is active
  useEffect(() => {
    if (!hasActiveQuiz) return;
    if (!window.history.state || !window.history.state.byterecallQuizGuard) {
      try {
        window.history.pushState({ byterecallQuizGuard: true }, '', window.location.href);
      } catch {
        /* ignore history errors */
      }
    }

    const handlePopState = () => {
      if (!sessionRef.current || allowNavRef.current) return;
      openExitDialogRef.current('/quiz', true);
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [hasActiveQuiz]);

  const openExitDialog = useCallback((target: string, fromPopstate = false) => {
    if (!sessionRef.current || allowNavRef.current) {
      navigate(target);
      return;
    }
    saveQuizPositionSync(sessionRef.current.currentIndex);
    exitDialogPreviousPauseRef.current = timerPaused;
    setTimerPaused(true);
    setPendingTarget(target);
    setExitFromPopstate(fromPopstate);
    setExitDialogOpen(true);
  }, [navigate, timerPaused]);
  openExitDialogRef.current = openExitDialog;

  const closeExitDialog = useCallback(() => {
    const wasPop = exitFromPopstate;
    setExitDialogOpen(false);
    setExitFromPopstate(false);
    setTimerPaused(exitDialogPreviousPauseRef.current);
    if (wasPop && sessionRef.current && !allowNavRef.current) {
      try {
        window.history.pushState({ byterecallQuizGuard: true }, '', window.location.href);
      } catch {
        /* ignore history errors */
      }
    }
  }, [exitFromPopstate]);

  const confirmLeaveQuiz = async () => {
    setLeavingQuiz(true);
    try {
      if (sessionRef.current) {
        const activeId = sessionRef.current.questionIds[sessionRef.current.currentIndex];
        if (activeId && !sessionRef.current.answers[activeId]?.submitted) {
          saveQuestionElapsedSync(activeId, elapsedSecondsRef.current);
        }
        await saveQuizPosition(sessionRef.current.currentIndex);
      }
    } catch {
      /* ignore save errors */
    }
    allowNavRef.current = true;
    setExitDialogOpen(false);
    navigate(pendingTarget || '/', { replace: exitFromPopstate });
  };

  const handleToggleOption = useCallback(
    (displayPos: number) => {
      if (graded || !currentQuestion) return;
      const origIdx = displayOrder[displayPos];
      if (typeof origIdx !== 'number') return;
      if (currentQuestion.type === 'MSQ') {
        setSelected((prev) => {
          const next = prev.includes(origIdx) ? prev.filter((i) => i !== origIdx) : [...prev, origIdx];
          next.sort((a, b) => a - b);
          return next;
        });
      } else {
        setSelected([origIdx]);
      }
    },
    [graded, currentQuestion, displayOrder],
  );

  const handleSubmit = useCallback(async () => {
    if (!currentQuestion || !session || graded || selected.length === 0 || submitting || timerPaused) return;
    if (tryAgainLocal || session.answers[currentQuestion.id]?.submitted) {
      const sortedSel = [...selected].sort((a, b) => a - b);
      const sortedKey = [...currentQuestion.correct].sort((a, b) => a - b);
      const isCorrect =
        sortedSel.length === sortedKey.length && sortedSel.every((v, idx) => v === sortedKey[idx]);
      setGraded({
        questionId: currentQuestion.id,
        selected: sortedSel,
        correctIndexes: sortedKey,
        isCorrect,
        explanation: currentQuestion.explanation,
        sourceHint: currentQuestion.sourceHint,
      });
      setTryAgainLocal(false);
      window.setTimeout(() => nextBtnRef.current?.focus(), 0);
      return;
    }
    setSubmitting(true);
    setInlineError('');
    try {
      const result = await submitAnswer(currentQuestion.id, selected, session.currentIndex, elapsedSeconds);
      setGraded(result);
      setSession((prev) =>
        prev
          ? {
              ...prev,
              answers: {
                ...prev.answers,
                [currentQuestion.id]: {
                  selected: result.selected,
                  submitted: true,
                  skipped: false,
                  correct: result.isCorrect,
                  elapsedSeconds,
                },
              },
              questionElapsedSeconds: { ...(prev.questionElapsedSeconds || {}), [currentQuestion.id]: elapsedSeconds },
            }
          : prev,
      );
      window.setTimeout(() => nextBtnRef.current?.focus(), 0);
    } catch (err) {
      setInlineError(err instanceof Error ? err.message : 'Unable to save answer.');
    } finally {
      setSubmitting(false);
    }
  }, [currentQuestion, session, graded, selected, submitting, tryAgainLocal, timerPaused, elapsedSeconds]);

  const handlePrevious = useCallback(async () => {
    if (!session || session.currentIndex <= 0 || questionNavigationLockRef.current) return;
    questionNavigationLockRef.current = true;
    setQuestionNavigationLocked(true);
    if (currentQuestion && !session.answers[currentQuestion.id]?.submitted) {
      saveQuestionElapsedSync(currentQuestion.id, elapsedSeconds);
    }
    try {
      const prevIdx = session.currentIndex - 1;
      const savedSession = await saveQuizPosition(prevIdx);
      const nextSess = savedSession || { ...session, currentIndex: prevIdx };
      setSession(nextSess);
      syncQuestionState(nextSess, questions);
      window.scrollTo({ top: 0, behavior: 'auto' });
    } catch {
      questionNavigationLockRef.current = false;
      setQuestionNavigationLocked(false);
      setInlineError('Could not return to the previous question. Please try again.');
    }
  }, [session, questions, syncQuestionState, currentQuestion, elapsedSeconds]);

  const handleSave = useCallback(async () => {
    if (!session) return;
    if (currentQuestion && !session.answers[currentQuestion.id]?.submitted) {
      saveQuestionElapsedSync(currentQuestion.id, elapsedSeconds);
    }
    await saveQuizPosition(session.currentIndex);
    setSaveNotice('Progress saved.');
    window.setTimeout(() => setSaveNotice(''), 2500);
  }, [session, currentQuestion, elapsedSeconds]);

  const handleTryAgain = useCallback(() => {
    setTryAgainLocal(true);
    setGraded(null);
    setSelected([]);
    setInlineError('');
  }, []);

  const toggleTimerPaused = useCallback(() => {
    setTimerPaused((paused) => !paused);
  }, []);

  const skipQuickTour = useCallback(() => recordTourChoice('skipped'), [recordTourChoice]);

  const beginQuickTour = useCallback(() => {
    tourChoiceRecordedRef.current = false;
    setTourStage('tour');
  }, []);

  const handleSkip = useCallback(async () => {
    if (!currentQuestion || !session || submitting || questionNavigationLockRef.current) return;
    questionNavigationLockRef.current = true;
    setQuestionNavigationLocked(true);
    setSubmitting(true);
    try {
      if (isLast) {
        await skipQuestion(currentQuestion.id, elapsedSeconds);
        await finishQuiz();
        allowNavRef.current = true;
        navigate('/quiz/results');
      } else {
        const nextSess = await skipQuestion(currentQuestion.id, elapsedSeconds);
        setSession(nextSess);
        syncQuestionState(nextSess, questions);
      }
    } catch {
      questionNavigationLockRef.current = false;
      setQuestionNavigationLocked(false);
      setInlineError('Could not skip this question. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }, [currentQuestion, session, submitting, isLast, navigate, syncQuestionState, questions, elapsedSeconds]);

  const handleNext = useCallback(async () => {
    if (!session || questionNavigationLockRef.current) return;
    questionNavigationLockRef.current = true;
    setQuestionNavigationLocked(true);
    try {
      if (isLast) {
        await finishQuiz();
        allowNavRef.current = true;
        navigate('/quiz/results');
        return;
      }
      const adv = await advanceQuiz();
      if (adv && !adv.done) {
        setSession(adv.session);
        syncQuestionState(adv.session, questions);
        window.scrollTo({ top: 0, behavior: 'auto' });
      } else {
        await finishQuiz();
        allowNavRef.current = true;
        navigate('/quiz/results');
      }
    } catch {
      questionNavigationLockRef.current = false;
      setQuestionNavigationLocked(false);
      setInlineError('Could not move to the next question. Please try again.');
    }
  }, [session, isLast, navigate, syncQuestionState, questions]);

  // Keyboard controls: 1-4 select, Enter submit/next, Esc opens exit dialog
  useEffect(() => {
    if (!hasActiveQuiz) return;

    const handleKeyDown = (ev: KeyboardEvent) => {
      // Let the tour (or its first-run prompt) own Escape while it is open.
      if (tourStage !== 'closed') return;
      if (ev.key === 'Escape') {
        if (exitDialogOpen) return; // Dialog handles Escape close itself
        ev.preventDefault();
        openExitDialog('/');
        return;
      }
      if (exitDialogOpen) return;

      const target = ev.target as HTMLElement | null;
      const tag = target?.tagName.toLowerCase() || '';
      const isQuizOption = target?.classList.contains('option-indicator') || false;
      if (tag === 'textarea' || (tag === 'input' && !isQuizOption)) return;
      if (ev.key.toLowerCase() === 'p') {
        ev.preventDefault();
        toggleTimerPaused();
        return;
      }
      if (!currentQuestion) return;

      if (!graded && ['1', '2', '3', '4'].includes(ev.key)) {
        ev.preventDefault();
        const pos = Number(ev.key) - 1;
        handleToggleOption(pos);
        optionInputRefs.current[pos]?.focus();
      } else if (ev.key === 'Enter' && tag !== 'a' && tag !== 'button' && !isQuizOption) {
        if (graded) {
          ev.preventDefault();
          handleNext();
        } else if (selected.length > 0) {
          ev.preventDefault();
          handleSubmit();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [hasActiveQuiz, tourStage, exitDialogOpen, openExitDialog, currentQuestion, graded, selected.length, handleToggleOption, handleNext, handleSubmit, toggleTimerPaused]);

  const handleSaveReport = async () => {
    if (!currentQuestion || savingReport) return;
    setSavingReport(true);
    try {
      const saved = await reportQuestion(currentQuestion.id, reportReason);
      setReportedMap((prev) => ({ ...prev, [currentQuestion.id]: saved }));
      setReportOpen(false);
      setReportReason('');
      setReportStatus('Report saved locally. Thank you. This item is flagged for review.');
    } finally {
      setSavingReport(false);
    }
  };

  const handleLayoutNavigate = (to: string, e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!hasActiveQuiz) return;
    e.preventDefault();
    openExitDialog(to);
  };

  const alreadyReported = currentQuestion ? Boolean(reportedMap[currentQuestion.id]) : false;
  const currentMarks = currentQuestion ? marksForQuestion(currentQuestion) : 1;
  const currentMarksLabel = currentQuestion?.type === 'MSQ'
    ? `+${formatQuestionMark(currentMarks)} · no negative`
    : `+${formatQuestionMark(currentMarks)} · ${formatMark(-currentMarks / 3)}`;

  useEffect(() => {
    const syncFullscreen = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', syncFullscreen);
    return () => document.removeEventListener('fullscreenchange', syncFullscreen);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      setInlineError('Full screen is unavailable in this browser.');
    }
  };

  return (
    <Layout
      hideNav
      onNavigate={handleLayoutNavigate}
      footerLinks={[
        { label: 'Home', to: '/' },
        { label: 'Quiz setup', to: '/quiz' },
        { label: 'Progress', to: '/progress' },
      ]}
    >
      {loading ? (
        <LoadingState label="Resuming quiz session…" rows={4} />
      ) : error ? (
        <ErrorState title="Unable to load quiz session" copy={error} onRetry={handleRetry} />
      ) : !currentQuestion || !session ? (
        <EmptyState
          title="No active quiz session"
          copy="Pick a subject, topic, and question count to start practising."
          to="/quiz"
          ctaLabel="Set up a quiz"
          secondaryTo="/"
          secondaryLabel="Back to Home"
        />
      ) : (
        <>
          <AnimatePresence mode="wait">
          <motion.div
            key={currentQuestion.id}
            className="quiz-page-column"
            variants={QUESTION_TRANSITION_VARIANTS}
            initial="hidden"
            animate="visible"
            exit="exit"
            onAnimationComplete={(definition) => {
              if (definition === 'visible') {
                setVisibleQuestionId(currentQuestion.id);
                questionNavigationLockRef.current = false;
                setQuestionNavigationLocked(false);
              }
            }}
          >
          <div className="quiz-topbar-meta">
            <div>
              <nav className="quiz-breadcrumb" aria-label="Breadcrumb">
                <span>Quiz</span>
                <span aria-hidden="true">›</span>
                <strong>{currentQuestion.subject}</strong>
                <span aria-hidden="true">›</span>
                <span>{currentQuestion.topic}</span>
              </nav>
              <div className="meta-line">
                <span>{currentQuestion.difficulty}</span>
                {saveNotice && (
                  <span className="meta-mono" role="status">
                    · {saveNotice}
                  </span>
                )}
              </div>
            </div>
            <div className="quiz-meta-actions">
              <span className="quiz-counter" aria-label={`Question ${session.currentIndex + 1} of ${questions.length}`}>
                {String(session.currentIndex + 1).padStart(2, '0')} / {String(questions.length).padStart(2, '0')}
              </span>
              <div data-quiz-tour="timer" className="quiz-timer-control">
                <span
                  className={`meta-mono is-md tabular quiz-timer-readout${isOverTime ? ' is-over-time' : ''}${flashingQuestionId === currentQuestion.id ? ' is-flashing-over-time' : ''}`}
                  aria-label={`${formatDuration(elapsedSeconds)} elapsed${isOverTime ? ', Over time' : ''}`}
                  role="timer"
                  style={{
                    color: isOverTime ? 'var(--red)' : `color-mix(in srgb, var(--accent) ${Math.round(100 - Math.min(elapsedSeconds / timeLimit, 1) * 34)}%, var(--ink) ${Math.round(Math.min(elapsedSeconds / timeLimit, 1) * 34)}%)`,
                  }}
                >
                  {formatDuration(elapsedSeconds)}{isOverTime && <span className="quiz-over-time-label">Over time</span>}
                </span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  aria-pressed={timerPaused}
                  aria-label={timerPaused ? 'Resume timer' : 'Pause timer'}
                  onClick={toggleTimerPaused}
                >
                  {timerPaused ? 'Resume' : 'Pause'}
                </button>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleSave}>
                Save
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => openExitDialog('/')}
              >
                Exit quiz
              </button>
            </div>
          </div>

          <div className="quiz-progress-squares" aria-label="Session progress">
            {questions.map((q, idx) => {
              const ans = session.answers[q.id];
              const isCurrent = idx === session.currentIndex;
              let cls = 'quiz-prog-sq';
              if (ans?.submitted && !ans.skipped) {
                cls += ans.correct ? ' is-correct' : ' is-wrong';
              } else if (ans?.skipped) {
                cls += ' is-skipped';
              }
              if (isCurrent) {
                cls += ' is-current';
              }
              return <span key={q.id} className={cls} aria-hidden="true" />;
            })}
          </div>

          <div className="quiz-session-content reveal">
            <div className="quiz-tools-row">
              <span data-quiz-tour="question-type" className="quiz-type-label">
                {currentQuestion.type === 'MSQ' ? 'MSQ · Select all that apply · Exact match' : 'MCQ · Select one'}
                <span className="quiz-marks-label">{currentMarksLabel}</span>
              </span>
              <div data-quiz-tour="tools" className="quiz-tools-actions">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setReportOpen((prev) => !prev);
                    setReportStatus('');
                    window.setTimeout(() => reportInputRef.current?.focus(), 0);
                  }}
                >
                  {alreadyReported ? 'Update report' : 'Report'}
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={toggleFullscreen}>
                  {isFullscreen ? 'Exit full screen' : 'Full screen'}
                </button>
              </div>
            </div>
            <QuestionCard
              question={currentQuestion}
              displayOrder={displayOrder}
              selected={selected}
              submitted={Boolean(graded)}
              correctIndexes={graded ? graded.correctIndexes : []}
              onToggleOption={handleToggleOption}
              optionInputRefs={optionInputRefs}
              inlineError={inlineError}
              paused={timerPaused}
              onResume={toggleTimerPaused}
            >
              <div data-quiz-tour="actions" className={`quiz-bottom-bar is-sticky-mobile${graded ? ' is-graded' : ''}`}>
                <div className="quiz-bottom-tools">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={session.currentIndex === 0 || submitting || questionNavigationLocked}
                    onClick={handlePrevious}
                  >
                    Previous
                  </button>
                  {!graded ? (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={submitting || questionNavigationLocked}
                      onClick={handleSkip}
                    >
                      Skip
                    </button>
                  ) : (
                    <button type="button" className="btn btn-secondary btn-sm" onClick={handleTryAgain}>
                      Try again
                    </button>
                  )}
                </div>
                {!graded ? (
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={selected.length === 0 || submitting || timerPaused || questionNavigationLocked}
                    onClick={handleSubmit}
                  >
                    {submitting ? 'Checking…' : 'Submit answer'}
                  </button>
                ) : (
                  <button ref={nextBtnRef} type="button" className="btn btn-primary" disabled={questionNavigationLocked} onClick={handleNext}>
                    {isLast ? 'View results' : 'Next question'}
                  </button>
                )}
              </div>
              {!graded ? (
                <p className="keyboard-hint">Keys: 1–4 select option · Enter submits · P pauses</p>
              ) : (
                <p className="keyboard-hint">Press Enter for {isLast ? 'results' : 'next question'} · P pauses</p>
              )}
            </QuestionCard>

            {tourStage === 'prompt' && visibleQuestionId === currentQuestion.id && (
              <Dialog
                open
                title="Want a quick tour?"
                description="A short guide will point out the question controls, timer, reporting and answer actions. The timer starts when the tour closes."
                onClose={skipQuickTour}
                actions={(
                  <>
                    <button type="button" className="btn btn-primary" onClick={beginQuickTour}>Yes, show me</button>
                    <button type="button" className="btn btn-secondary" onClick={skipQuickTour}>Skip</button>
                  </>
                )}
              />
            )}

            {reportOpen && (
              <div className="report-box stack-sm quiz-report-box">
                <label htmlFor="report-reason" className="field-label is-flush">Optional note on the issue</label>
                <textarea
                  ref={reportInputRef}
                  id="report-reason"
                  className="report-textarea"
                  placeholder="e.g., Ambiguous wording, wrong answer key, or typo in source hint"
                  value={reportReason}
                  onChange={(ev) => setReportReason(ev.target.value)}
                />
                <div className="btn-row">
                  <button type="button" className="btn btn-primary btn-sm" disabled={savingReport} onClick={handleSaveReport}>
                    Save report
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setReportOpen(false)}>Cancel</button>
                </div>
              </div>
            )}
            {reportStatus && <p className="inline-notice is-info mt-xs" role="status">{reportStatus}</p>}

            <div>
              {graded ? (
                <aside
                  className={`feedback-panel${graded.isCorrect ? '' : ' is-wrong-verdict'}`}
                  aria-live="polite"
                >
                  <div className="verdict-row">
                    <div className={`verdict-title${graded.isCorrect ? '' : ' is-wrong'}`}>
                      <span className={`verdict-mark ${graded.isCorrect ? 'is-correct' : 'is-wrong'}`} aria-hidden="true">
                        {graded.isCorrect ? '✓' : '×'}
                      </span>
                      <span>
                        {graded.isCorrect
                          ? `Correct · +${formatQuestionMark(currentMarks)} mark${currentMarks === 1 ? '' : 's'}`
                          : currentQuestion.type === 'MCQ'
                            ? `Incorrect · ${formatMark(-currentMarks / 3)} marks`
                            : 'Incorrect · 0 marks'}
                      </span>
                    </div>
                    <span className="meta-mono">
                      Key: {toDisplayLetters(graded.correctIndexes, displayOrder)} · Yours:{' '}
                      {toDisplayLetters(graded.selected, displayOrder) || 'None'}
                    </span>
                  </div>
                  <p className="explanation-body">
                    <RichText text={graded.explanation} />
                  </p>
                  {graded.sourceHint?.trim() && <div className="source-hint">Source: {graded.sourceHint}</div>}
                </aside>
              ) : null}
            </div>
          </div>
          </motion.div>
          </AnimatePresence>
        </>
      )}

      <Dialog
        open={exitDialogOpen}
        title="Leave this quiz?"
        description="Submitted answers and quiz progress are saved. Unsubmitted selections are not saved."
        onClose={closeExitDialog}
        initialFocusId="exit-keep-btn"
        actions={
          <>
            <button
              type="button"
              id="exit-keep-btn"
              className="btn btn-ghost"
              onClick={closeExitDialog}
            >
              Keep going
            </button>
            <button
              type="button"
              className="btn btn-danger"
              disabled={leavingQuiz}
              onClick={confirmLeaveQuiz}
            >
              {leavingQuiz ? 'Saving…' : 'Leave quiz'}
            </button>
          </>
        }
      />
    </Layout>
  );
}
