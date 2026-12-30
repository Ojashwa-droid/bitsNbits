import { useQuizMode } from '../hooks/useQuizMode';
import { useCallback, useEffect, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useDemoAccess } from '../hooks/useDemoAccess';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { getUrlStateOverride } from '../api/client';
import { Layout } from '../components/Layout';
import { Illustration } from '../components/Illustration';
import { OptionItem } from '../components/OptionItem';
import { PageTransitionLink as Link, usePageNavigate } from '../components/PageTransition';
import { RichText } from '../components/RichText';
import { SegmentedControl } from '../components/SegmentedControl';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import type { QuizResult } from '../types';
import { formatDuration, optionLetter } from '../utils/format';
import { calculateQuizMarks, formatMark, marksForQuestion } from '../utils/quizScore';
import { DISCLOSURE_INSTANT_VARIANTS, DISCLOSURE_TRANSITION_VARIANTS } from '../motion/config';

type ReviewFilter = 'WRONG' | 'SKIPPED' | 'ALL';

export function QuizResultsPage() {
  const { api: { getLastResult, startQuiz }, base, isDemo, resetDemo } = useQuizMode();
  const { endDemo } = useDemoAccess();
  const replaceNavigate = useNavigate();
  useDocumentTitle('Results | bitsNbits');
  const reduceMotion = useReducedMotion();
  const navigate = usePageNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [result, setResult] = useState<QuizResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>('WRONG');
  const [retrying, setRetrying] = useState(false);
  const [leavingDemo, setLeavingDemo] = useState(false);
  const [expandedItems, setExpandedItems] = useState<Record<string, boolean>>({});
  const [pendingReviewId, setPendingReviewId] = useState<string | null>(null);

  const stateParam = searchParams.get('state') || '';

  const init = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getLastResult();
      setResult(data);
      setReviewFilter(data && data.wrongCount > 0 ? 'WRONG' : 'ALL');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong while loading your last session.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    init();
  }, [init, stateParam]);

  useEffect(() => {
    if (!pendingReviewId) return;
    const id = pendingReviewId;
    const timer = window.setTimeout(() => {
      document.getElementById(`review-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setPendingReviewId(null);
    }, 80);
    return () => window.clearTimeout(timer);
  }, [pendingReviewId, reviewFilter]);

  const handleRetry = () => {
    if (getUrlStateOverride() === 'error') {
      const next = new URLSearchParams(searchParams);
      next.delete('state');
      setSearchParams(next, { replace: true });
      return;
    }
    init();
  };

  const handleRetryWrong = async () => {
    if (!result || retrying) return;
    const wrongIds = result.items
      .filter((it) => !it.correct && !it.skipped && !it.untried)
      .map((it) => it.question.id);
    if (wrongIds.length === 0) return;

    setRetrying(true);
    try {
      await startQuiz({
        questionIds: wrongIds,
        subject: result.config.subject,
        topic: 'ALL',
        type: 'MIXED',
        label: 'Retry wrong answers',
      });
      navigate(`${base}/session`);
    } catch {
      setRetrying(false);
    }
  };

  const handleDemoExit = (end: boolean) => {
    if (!resetDemo || leavingDemo) return;
    setLeavingDemo(true);
    resetDemo();
    if (end) {
      endDemo();
      replaceNavigate('/login', { replace: true });
    } else {
      navigate(base, { replace: true });
    }
  };

  let body = null;
  if (loading) {
    body = <LoadingState label="Loading quiz results…" rows={4} />;
  } else if (error) {
    body = <ErrorState title="Unable to load quiz results" copy={error} onRetry={handleRetry} />;
  } else if (!result) {
    body = (
      <EmptyState
        title="No completed quiz yet"
        copy="Finish a practice session to see your score, outcome grid, and wrong-answer review."
        to={base}
        ctaLabel="Start a quiz"
        secondaryTo="/"
        secondaryLabel="Back to Home"
      />
    );
  } else {
    const marks = calculateQuizMarks(result.items);
    const untriedCount = result.untriedCount;
    const answeredCount = result.answeredCount;
    const accuracyDetail = `${result.correctCount} of ${answeredCount} attempted`;

    const wrongIds = result.items
      .filter((it) => !it.correct && !it.skipped && !it.untried)
      .map((it) => it.question.id);

    const visibleItems = result.items.filter((it) => {
      if (reviewFilter === 'ALL') return true;
      if (reviewFilter === 'SKIPPED') return it.skipped || it.untried;
      return !it.correct && !it.skipped && !it.untried;
    });

    type BreakdownRow = {
      topic: string;
      correct: number;
      wrong: number;
      skipped: number;
      untried: number;
      maximum: number;
      earned: number;
      lost: number;
    };
    const makeRow = (topic: string): BreakdownRow => ({
      topic, correct: 0, wrong: 0, skipped: 0, untried: 0, maximum: 0, earned: 0, lost: 0,
    });
    const subjects = new Map<string, Map<string, { total: BreakdownRow; subtopics: Map<string, BreakdownRow> }>>();
    let topicCount = 0;
    result.items.forEach((item) => {
      const subject = item.question.subject || 'Other';
      const topic = item.question.topic || 'Other';
      const subtopic = item.question.subtopic || 'Unspecified subtopic';
      const topics = subjects.get(subject) ?? new Map();
      if (!subjects.has(subject)) subjects.set(subject, topics);
      if (!topics.has(topic)) {
        topics.set(topic, { total: makeRow(topic), subtopics: new Map() });
        topicCount++;
      }
      const entry = topics.get(topic)!;
      const detail = entry.subtopics.get(subtopic) ?? makeRow(subtopic);
      entry.subtopics.set(subtopic, detail);
      const itemMarks = marksForQuestion(item.question);
      for (const row of [entry.total, detail]) {
        row.maximum += itemMarks;
        if (item.correct) {
          row.correct += 1;
          row.earned += itemMarks;
        } else if (item.untried) {
          row.untried += 1;
        } else if (item.skipped) {
          row.skipped += 1;
        } else {
          row.wrong += 1;
          if (item.question.type === 'MCQ') row.lost += itemMarks / 3;
        }
      }
    });

    const breakdownStats = (row: BreakdownRow) => <>
      <span className="quiz-topic-counts">
        {row.correct} correct · {row.wrong} wrong · {row.skipped} skipped
        {row.untried > 0 ? ` · ${row.untried} not tried` : ''}
      </span>
      <span className="meta-mono tabular">{formatMark(row.earned - row.lost)} / {formatMark(row.maximum)} marks</span>
    </>;

    const jumpToReview = (item: QuizResult['items'][number]) => {
      const targetFilter: ReviewFilter = item.correct && reviewFilter !== 'ALL' ? 'ALL' :
        (item.skipped || item.untried) && reviewFilter === 'WRONG' ? 'SKIPPED' : reviewFilter;
      setReviewFilter(targetFilter);
      setExpandedItems((previous) => ({ ...previous, [item.question.id]: true }));
      setPendingReviewId(item.question.id);
    };

    body = (
      <div className="quiz-results-content stack-xl reveal">
        <div className="stats-strip quiz-results-score-strip">
          <div className="stat-cell">
            <span className="stat-label">Net score</span>
            <span className="stat-value">
              {formatMark(marks.net)} / {formatMark(marks.maximum)}
            </span>
            <span className="stat-sub">{result.endedEarly ? 'Ended early' : result.config.label || 'Quiz session'}</span>
          </div>
          <div className="stat-cell">
            <span className="stat-label">Marks earned</span>
            <span className="stat-value">{formatMark(marks.earned)}</span>
            <span className="stat-sub">Correct answers</span>
          </div>
          <div className="stat-cell">
            <span className="stat-label">Marks lost</span>
            <span className="stat-value">{formatMark(marks.lost)}</span>
            <span className="stat-sub">MCQ penalties</span>
          </div>
          <div className="stat-cell">
            <span className="stat-label">Accuracy</span>
            <span className="stat-value">{result.accuracy === null ? '—' : `${result.accuracy}%`}</span>
            <span className="stat-sub">{accuracyDetail}</span>
          </div>
          <div className="stat-cell">
            <span className="stat-label">Time taken</span>
            <span className="stat-value">{formatDuration(result.elapsedSeconds)}</span>
            <span className="stat-sub">This quiz</span>
          </div>
        </div>
        <section className="quiz-results-section stack-md" aria-label="Question outcome grid">
          <div className="panel-heading-bar is-flush">
            <h2 className="section-title">Outcome grid</h2>
            <span className="meta-mono tabular">{result.total} questions</span>
          </div>

          <div className="matrix-legend" role="list">
            <span className="legend-item" role="listitem">
              <span className="result-square is-swatch is-correct" aria-hidden="true" />
              Solid = Correct ({result.correctCount})
            </span>
            <span className="legend-item" role="listitem">
              <span className="result-square is-swatch is-wrong" aria-hidden="true" />
              Hatched = Wrong ({result.wrongCount})
            </span>
            {(result.skippedCount > 0 || untriedCount === 0) && (
              <span className="legend-item" role="listitem">
                <span className="result-square is-swatch is-skipped" aria-hidden="true" />
                Outlined = Skipped ({result.skippedCount})
              </span>
            )}
            {untriedCount > 0 && (
              <span className="legend-item" role="listitem">
                <span className="result-square is-swatch is-untried" aria-hidden="true" />
                Outlined = Not tried ({untriedCount})
              </span>
            )}
          </div>

          <div className="result-square-grid">
            {result.items.map((it, idx) => {
              const cls = it.correct
                ? 'is-correct'
                : it.untried
                  ? 'is-untried'
                  : it.skipped
                    ? 'is-skipped'
                    : 'is-wrong';
              const sym = it.correct ? '✓' : it.untried ? '·' : it.skipped ? '↷' : '×';
              const statusLabel = it.correct ? 'Correct' : it.untried ? 'Not tried' : it.skipped ? 'Skipped' : 'Wrong';
              return (
                <a
                  key={it.question.id}
                  className={`result-square ${cls}`}
                  href={`#review-${it.question.id}`}
                  aria-label={`Question ${idx + 1}: ${statusLabel}`}
                  onClick={(event) => {
                    event.preventDefault();
                    jumpToReview(it);
                  }}
                >
                  <span aria-hidden="true">{sym}</span>
                </a>
              );
            })}
          </div>

          <div className="btn-row btn-row-stack-mobile">
            {wrongIds.length > 0 && (
              <button
                type="button"
                className={`btn ${isDemo ? 'btn-secondary' : 'btn-primary'}`}
                disabled={retrying || leavingDemo}
                onClick={handleRetryWrong}
              >
                {retrying ? 'Preparing…' : `Retry wrong answers (${wrongIds.length})`}
              </button>
            )}
            {isDemo ? (
              <>
                <button type="button" className="btn btn-primary" disabled={leavingDemo || retrying} onClick={() => handleDemoExit(false)}>
                  Retry demo
                </button>
                <button type="button" className="btn btn-secondary" disabled={leavingDemo || retrying} onClick={() => handleDemoExit(true)}>
                  End demo
                </button>
              </>
            ) : (
              <Link
                className={`btn ${wrongIds.length === 0 ? 'btn-primary' : 'btn-secondary'}`}
                to={base}
              >
                New quiz
              </Link>
            )}
            {!isDemo && <Link className="btn btn-secondary" to="/progress">
              View progress
            </Link>}
          </div>
        </section>

        <section className="quiz-results-section stack-sm" aria-label="Topic breakdown">
          <div className="panel-heading-bar is-flush">
            <h2 className="section-title">Topic breakdown</h2>
            <span className="meta-mono tabular">{topicCount} {topicCount === 1 ? 'topic' : 'topics'}</span>
          </div>
          <div className="quiz-topic-breakdown">
            {[...subjects].map(([subject, topics]) => (
              <div className="quiz-breakdown-subject" key={subject}>
                <h3>{subject}</h3>
                {[...topics].map(([topic, entry]) => (
                  <div className="quiz-breakdown-topic" key={topic}>
                    <div className="quiz-topic-row"><strong>{topic}</strong>{breakdownStats(entry.total)}</div>
                    {[...entry.subtopics.values()].map((row) => (
                      <div className="quiz-topic-row quiz-subtopic-row" key={row.topic}>
                        <span>{row.topic}</span>{breakdownStats(row)}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </section>

        <section className="stack-md" aria-label="Review answers">
          <div className="quiz-results-review-heading">
            <div className="panel-heading-bar is-flush">
              <h2 className="section-title">Quiz summary</h2>
              <span className="meta-mono tabular">{visibleItems.length} shown</span>
            </div>
            <SegmentedControl<ReviewFilter>
              mode="toggle"
              ariaLabel="Review filter"
              className="quiz-results-filter"
              options={[
                { value: 'WRONG', label: `Wrong (${result.wrongCount})` },
                { value: 'SKIPPED', label: `Skipped (${result.skippedCount + untriedCount})` },
                { value: 'ALL', label: `All (${result.total})` },
              ]}
              value={reviewFilter}
              onChange={setReviewFilter}
            />
          </div>

          {visibleItems.length === 0 ? (
            <div className="state-box quiz-review-empty">
              <h3 className="state-title">
                {reviewFilter === 'WRONG'
                  ? 'No wrong answers in this quiz'
                  : reviewFilter === 'SKIPPED'
                    ? 'No skipped questions'
                    : 'No questions to review'}
              </h3>
              <p className="state-copy mb-0">
                {reviewFilter === 'WRONG'
                  ? 'Questions you skipped or did not answer are listed in Skipped.'
                  : reviewFilter === 'SKIPPED'
                    ? 'Every question in this quiz was answered.'
                    : 'This quiz has no saved questions.'}
              </p>
            </div>
          ) : (
            <div className="review-list quiz-results-review-list">
              {visibleItems.map((it) => {
                const q = it.question;
                const qNum = result.items.indexOf(it) + 1;
                const isWrongItem = !it.correct && !it.skipped && !it.untried;
                const status = it.correct
                  ? 'Correct'
                  : it.untried
                    ? 'Not tried'
                    : it.skipped
                      ? 'Skipped'
                      : 'Wrong';
                const expanded = Boolean(expandedItems[q.id]);

                return (
                  <article key={q.id} id={`review-${q.id}`} className={`review-card${isWrongItem ? ' is-wrong' : ''}`}>
                    <button
                      type="button"
                      className="quiz-review-summary"
                      aria-expanded={expanded}
                      aria-controls={`review-content-${q.id}`}
                      onClick={() => setExpandedItems((previous) => ({ ...previous, [q.id]: !previous[q.id] }))}
                    >
                      <span className="quiz-review-summary-meta">
                        <span className="meta-mono is-strong">Q{String(qNum).padStart(2, '0')}</span>
                        <span>{q.topic}</span>
                        <span>{q.type}</span>
                        <span className={`quiz-review-status ${isWrongItem ? 'is-wrong' : it.correct ? 'is-correct' : ''}`}>{status}</span>
                      </span>
                      <span className="quiz-review-summary-question"><RichText text={q.stem} /></span>
                      <svg className={`quiz-review-chevron dashboard-subject-chevron${expanded ? ' is-open' : ''}`} aria-hidden="true" viewBox="0 0 16 16"><path d="m4 6 4 4 4-4" /></svg>
                    </button>
                    <div id={`review-content-${q.id}`} className="quiz-review-content-shell">
                      <AnimatePresence initial={false}>
                        {expanded && (
                          <motion.div
                            className="quiz-review-content"
                            initial={reduceMotion ? false : 'closed'}
                            animate="open"
                            exit="closed"
                            variants={reduceMotion ? DISCLOSURE_INSTANT_VARIANTS : DISCLOSURE_TRANSITION_VARIANTS}
                          >
                        <div className="quiz-review-question-box"><RichText text={q.stem} /></div>
                        <div className="quiz-review-answer-details">
                          <p>
                            <strong>Your selection:</strong>{' '}
                            {it.selected.length ? it.selected.map(optionLetter).join(', ') : 'Not answered'}
                          </p>
                          <p>
                            <strong>Correct answer{q.correct.length === 1 ? '' : 's'}:</strong>{' '}
                            {q.correct.map(optionLetter).join(', ')}
                          </p>
                          <p>
                            <strong>Time spent:</strong>{' '}
                            {typeof it.elapsedSeconds === 'number' ? formatDuration(it.elapsedSeconds) : 'Not recorded for this result'}
                          </p>
                        </div>
                        <div className="options-list quiz-review-options" role={q.type === 'MSQ' ? 'group' : 'radiogroup'} aria-label={`Question ${qNum} answer options`}>
                          {q.options.map((option, index) => (
                            <OptionItem
                              key={`${q.id}-review-${index}`}
                              questionId={q.id}
                              questionType={q.type}
                              displayPos={index}
                              text={option}
                              selected={it.selected.includes(index)}
                              submitted
                              isCorrectOption={q.correct.includes(index)}
                              showUnselectedCorrect
                              onSelect={() => undefined}
                            />
                          ))}
                        </div>
                        <div className="quiz-review-explanation">
                          <p className="explanation-body"><RichText text={q.explanation} /></p>
                          {q.sourceHint?.trim() && <div className="review-source-line">Source: {q.sourceHint}</div>}
                        </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    );
  }

  // Demo data is memory-only. Old history entries cannot reopen a cleared result.
  if (isDemo && !loading && !error && !result) return <Navigate to="/login" replace />;

  return (
    <Layout
      hideNav={isDemo}
      minimalFooter={isDemo}
      footerLinks={[
        { label: 'Home', to: '/' },
        { label: 'Quiz setup', to: base },
        { label: 'Progress', to: '/progress' },
      ]}
    >
      <div className="quiz-results-page">
        <header className="quiz-results-header">
          <div>
            <h1>Quiz results</h1>
            {result && !loading && !error && (
              <p>{result.config.subject} · {result.config.topic === 'ALL' ? 'All topics' : result.config.topic}</p>
            )}
          </div>
          {result && !loading && !error && (
            <Illustration name="online-test" hideOnMobile maxWidthDesktop={108} className="quiz-results-illustration" />
          )}
        </header>
        {body}
      </div>
    </Layout>
  );
}
