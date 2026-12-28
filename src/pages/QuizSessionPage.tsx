import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  advanceQuiz,
  finishQuiz,
  getActiveQuiz,
  reportQuestion,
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

export function QuizSessionPage() {
  useDocumentTitle('Quiz — bitsNbits');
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

  const [elapsed, setElapsed] = useState(0);
  const [showTimer, setShowTimer] = useState(true);
  const [saveNotice, setSaveNotice] = useState('');
  const [tryAgainLocal, setTryAgainLocal] = useState(false);

  const [exitDialogOpen, setExitDialogOpen] = useState(false);
  const [pendingTarget, setPendingTarget] = useState('/');
  const [exitFromPopstate, setExitFromPopstate] = useState(false);
  const [leavingQuiz, setLeavingQuiz] = useState(false);

  const allowNavRef = useRef(false);
  const sessionRef = useRef<QuizSession | null>(null);
  const optionButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);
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

    const existing = sess.answers[q.id];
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
      setElapsed(Math.max(0, Math.floor((Date.now() - data.session.startedAt) / 1000)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong while resuming your quiz.');
    } finally {
      setLoading(false);
    }
  }, [syncQuestionState]);

  useEffect(() => {
    init();
  }, [init, stateParam]);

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
  const isLast = session ? session.currentIndex >= questions.length - 1 : false;

  // Live timer
  useEffect(() => {
    if (!session || !questions.length) return;
    const tick = () => {
      setElapsed(Math.max(0, Math.floor((Date.now() - session.startedAt) / 1000)));
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [session, questions.length]);

  // Save position on page unload / tab close
  useEffect(() => {
    const saveOnUnload = () => {
      if (sessionRef.current && !allowNavRef.current) {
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
      saveQuizPositionSync(sessionRef.current.currentIndex);
      setPendingTarget('/quiz');
      setExitFromPopstate(true);
      setExitDialogOpen(true);
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [hasActiveQuiz]);

  const openExitDialog = useCallback((target: string) => {
    if (!sessionRef.current || allowNavRef.current) {
      navigate(target);
      return;
    }
    saveQuizPositionSync(sessionRef.current.currentIndex);
    setPendingTarget(target);
    setExitFromPopstate(false);
    setExitDialogOpen(true);
  }, [navigate]);

  const closeExitDialog = useCallback(() => {
    const wasPop = exitFromPopstate;
    setExitDialogOpen(false);
    setExitFromPopstate(false);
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
    if (!currentQuestion || !session || graded || selected.length === 0 || submitting) return;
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
      const result = await submitAnswer(currentQuestion.id, selected, session.currentIndex);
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
                },
              },
            }
          : prev,
      );
      window.setTimeout(() => nextBtnRef.current?.focus(), 0);
    } catch (err) {
      setInlineError(err instanceof Error ? err.message : 'Unable to save answer.');
    } finally {
      setSubmitting(false);
    }
  }, [currentQuestion, session, graded, selected, submitting, tryAgainLocal]);

  const handlePrevious = useCallback(async () => {
    if (!session || session.currentIndex <= 0) return;
    const prevIdx = session.currentIndex - 1;
    await saveQuizPosition(prevIdx);
    const nextSess = { ...session, currentIndex: prevIdx };
    setSession(nextSess);
    syncQuestionState(nextSess, questions);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [session, questions, syncQuestionState]);

  const handleSave = useCallback(async () => {
    if (!session) return;
    await saveQuizPosition(session.currentIndex);
    setSaveNotice('Progress saved.');
    window.setTimeout(() => setSaveNotice(''), 2500);
  }, [session]);

  const handleTryAgain = useCallback(() => {
    setTryAgainLocal(true);
    setGraded(null);
    setSelected([]);
    setInlineError('');
  }, []);

  const handleSkip = useCallback(async () => {
    if (!currentQuestion || !session || submitting) return;
    setSubmitting(true);
    try {
      if (isLast) {
        await skipQuestion(currentQuestion.id);
        await finishQuiz();
        allowNavRef.current = true;
        navigate('/quiz/results');
      } else {
        const nextSess = await skipQuestion(currentQuestion.id);
        setSession(nextSess);
        syncQuestionState(nextSess, questions);
      }
    } catch {
      setInlineError('Could not skip this question. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }, [currentQuestion, session, submitting, isLast, navigate, syncQuestionState, questions]);

  const handleNext = useCallback(async () => {
    if (!session) return;
    if (isLast) {
      try {
        await finishQuiz();
        allowNavRef.current = true;
        navigate('/quiz/results');
      } catch {
        setInlineError('Could not finalize results. Please try again.');
      }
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
  }, [session, isLast, navigate, syncQuestionState, questions]);

  // Keyboard controls: 1-4 select, Enter submit/next, Esc opens exit dialog
  useEffect(() => {
    if (!hasActiveQuiz) return;

    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        if (exitDialogOpen) return; // Dialog handles Escape close itself
        ev.preventDefault();
        openExitDialog('/');
        return;
      }
      if (exitDialogOpen) return;

      const tag = ((ev.target as HTMLElement | null)?.tagName || '').toLowerCase();
      if (tag === 'textarea' || tag === 'input') return;
      if (!currentQuestion) return;

      if (!graded && ['1', '2', '3', '4'].includes(ev.key)) {
        ev.preventDefault();
        const pos = Number(ev.key) - 1;
        handleToggleOption(pos);
        optionButtonRefs.current[pos]?.focus();
      } else if (ev.key === 'Enter' && tag !== 'a' && tag !== 'button') {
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
  }, [hasActiveQuiz, exitDialogOpen, openExitDialog, currentQuestion, graded, selected.length, handleToggleOption, handleNext, handleSubmit]);

  const handleSaveReport = async () => {
    if (!currentQuestion || savingReport) return;
    setSavingReport(true);
    try {
      const saved = await reportQuestion(currentQuestion.id, reportReason);
      setReportedMap((prev) => ({ ...prev, [currentQuestion.id]: saved }));
      setReportOpen(false);
      setReportReason('');
      setReportStatus('Report saved locally. Thank you — this item is flagged for review.');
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
              {showTimer && (
                <span className="meta-mono is-md tabular" aria-label="Elapsed time">
                  {formatDuration(elapsed)}
                </span>
              )}
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                aria-pressed={!showTimer}
                onClick={() => setShowTimer((prev) => !prev)}
              >
                {showTimer ? 'Hide timer' : 'Show timer'}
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

          <div className="split-grid reveal">
            <QuestionCard
              question={currentQuestion}
              displayOrder={displayOrder}
              selected={selected}
              submitted={Boolean(graded)}
              correctIndexes={graded ? graded.correctIndexes : []}
              onToggleOption={handleToggleOption}
              optionButtonRefs={optionButtonRefs}
              inlineError={inlineError}
            >
              {!graded ? (
                <>
                  <div className="quiz-bottom-bar is-sticky-mobile">
                    <div className="quiz-bottom-tools">
                      <button type="button" className="btn btn-secondary btn-sm" onClick={handleSave}>
                        Save
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => {
                          setReportOpen((prev) => !prev);
                          setReportStatus('');
                          window.setTimeout(() => reportInputRef.current?.focus(), 0);
                        }}
                      >
                        Report
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        disabled={session.currentIndex === 0 || submitting}
                        onClick={handlePrevious}
                      >
                        Previous
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        disabled={submitting}
                        onClick={handleSkip}
                      >
                        Skip
                      </button>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-block"
                      disabled={selected.length === 0 || submitting}
                      onClick={handleSubmit}
                    >
                      {submitting ? 'Checking…' : 'Submit answer'}
                    </button>
                  </div>
                  <p className="keyboard-hint">Keys: 1–4 select option · Enter submits</p>
                </>
              ) : (
                <>
                  <div className="quiz-action-bar is-sticky-mobile is-mobile-only is-single">
                    <button type="button" className="btn btn-primary btn-block" onClick={handleNext}>
                      {isLast ? 'View results' : 'Next question'}
                    </button>
                  </div>
                  <p className="keyboard-hint">Press Enter for {isLast ? 'results' : 'next question'}</p>
                </>
              )}
            </QuestionCard>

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
                      <span>{graded.isCorrect ? 'Correct — Exact match' : 'Incorrect — No partial marks'}</span>
                    </div>
                    <span className="meta-mono">
                      Key: {toDisplayLetters(graded.correctIndexes, displayOrder)} · Yours:{' '}
                      {toDisplayLetters(graded.selected, displayOrder) || 'None'}
                    </span>
                  </div>
                  <p className="explanation-body">
                    <RichText text={graded.explanation} />
                  </p>
                  <div className="source-hint">Source: {graded.sourceHint}</div>
                  <hr className="divider" />
                  <div className="row-between">
                    {alreadyReported && !reportOpen ? (
                      <span className="meta-mono">✓ Question reported</span>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => {
                          setReportOpen((prev) => !prev);
                          setReportStatus('');
                          window.setTimeout(() => reportInputRef.current?.focus(), 0);
                        }}
                      >
                        {alreadyReported ? 'Update report' : 'Report question'}
                      </button>
                    )}
                    <div className="btn-row">
                      <button type="button" className="btn btn-secondary btn-sm" onClick={handleTryAgain}>
                        Try again
                      </button>
                      <button
                        ref={nextBtnRef}
                        type="button"
                        className="btn btn-primary"
                        onClick={handleNext}
                      >
                        {isLast ? 'View results' : 'Next question'}
                      </button>
                    </div>
                  </div>

                  {reportOpen && (
                    <div className="report-box stack-sm">
                      <label htmlFor="report-reason" className="field-label is-flush">
                        Optional note on the issue
                      </label>
                      <textarea
                        ref={reportInputRef}
                        id="report-reason"
                        className="report-textarea"
                        placeholder="e.g., Ambiguous wording, wrong answer key, or typo in source hint"
                        value={reportReason}
                        onChange={(ev) => setReportReason(ev.target.value)}
                      />
                      <div className="btn-row">
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={savingReport}
                          onClick={handleSaveReport}
                        >
                          Save report
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => setReportOpen(false)}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  {reportStatus && (
                    <p className="inline-notice is-info mt-xs" role="status">
                      {reportStatus}
                    </p>
                  )}
                </aside>
              ) : (
                <aside className="flat-section stack-md" aria-label="Question details">
                  <div className="panel-heading-bar is-flush">
                    <h2 className="section-title">Marking guide</h2>
                    <span className="meta-mono is-sm">{currentQuestion.difficulty}</span>
                  </div>
                  <p className="copy-muted is-prose">
                    {currentQuestion.type === 'MSQ'
                      ? 'This is a Multiple Select Question (MSQ). Choose every correct option. You only get the mark if your selected set matches the answer key exactly.'
                      : 'This is a Multiple Choice Question (MCQ). Choose the single best option out of four.'}
                  </p>
                  <div className="meta-line">
                    <span>No partial marks</span>
                    <span className="meta-sep" aria-hidden="true">
                      ·
                    </span>
                    <span>No negative marking</span>
                  </div>
                  <p className="source-hint">Source hint revealed after you submit.</p>
                  {reportOpen && (
                    <div className="report-box stack-sm">
                      <label htmlFor="report-reason" className="field-label is-flush">
                        Optional note on the issue
                      </label>
                      <textarea
                        ref={reportInputRef}
                        id="report-reason"
                        className="report-textarea"
                        placeholder="e.g., Ambiguous wording, wrong answer key, or typo in source hint"
                        value={reportReason}
                        onChange={(ev) => setReportReason(ev.target.value)}
                      />
                      <div className="btn-row">
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={savingReport}
                          onClick={handleSaveReport}
                        >
                          Save report
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => setReportOpen(false)}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                  {reportStatus && (
                    <p className="inline-notice is-info mt-xs" role="status">
                      {reportStatus}
                    </p>
                  )}
                </aside>
              )}
            </div>
          </div>
        </>
      )}

      <Dialog
        open={exitDialogOpen}
        title="Leave this quiz?"
        description="Your answers so far are saved."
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
