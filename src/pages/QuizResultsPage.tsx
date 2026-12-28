import { Fragment, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getLastResult, startQuiz } from '../api';
import { getUrlStateOverride } from '../api/client';
import { Layout } from '../components/Layout';
import { Illustration } from '../components/Illustration';
import { PageTransitionLink as Link, usePageNavigate } from '../components/PageTransition';
import { RichText } from '../components/RichText';
import { SegmentedControl } from '../components/SegmentedControl';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import type { QuizResult } from '../types';
import { formatDuration, optionLetter } from '../utils/format';

type ReviewFilter = 'WRONG' | 'ALL_MISSED' | 'ALL';

function ChoiceList({ indexes, options }: { indexes: number[]; options: string[] }) {
  if (!indexes || indexes.length === 0) return <>Skipped</>;
  return (
    <>
      {indexes.map((idx, pos) => (
        <Fragment key={`${idx}-${pos}`}>
          {pos > 0 && '  /  '}
          {optionLetter(idx)}. <RichText text={options[idx] || ''} />
        </Fragment>
      ))}
    </>
  );
}

export function QuizResultsPage() {
  useDocumentTitle('Results — bitsNbits');
  const navigate = usePageNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [result, setResult] = useState<QuizResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>('WRONG');
  const [retrying, setRetrying] = useState(false);

  const stateParam = searchParams.get('state') || '';

  const init = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getLastResult();
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong while loading your last session.');
    } finally {
      setLoading(false);
    }
  }, []);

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
      navigate('/quiz/session');
    } catch {
      setRetrying(false);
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
        to="/quiz"
        ctaLabel="Start a quiz"
        secondaryTo="/"
        secondaryLabel="Back to Home"
      />
    );
  } else {
    const untriedCount = result.untriedCount;
    const answeredCount = result.answeredCount;
    const notTriedTotal = result.skippedCount + untriedCount;
    const scoreAccuracyLabel =
      answeredCount > 0 && result.accuracy !== null ? `${result.accuracy}% exact match` : 'No answers submitted';

    const wrongIds = result.items
      .filter((it) => !it.correct && !it.skipped && !it.untried)
      .map((it) => it.question.id);

    const visibleItems = result.items.filter((it) => {
      if (reviewFilter === 'ALL') return true;
      if (reviewFilter === 'ALL_MISSED') return !it.correct;
      return !it.correct && !it.skipped && !it.untried;
    });

    body = (
      <div className="stack-xl reveal">
        <div className="stats-strip cols-4">
          <div className="stat-cell">
            <span className="stat-label">Score</span>
            <span className="stat-value">
              {result.correctCount} / {result.endedEarly ? answeredCount : result.total}
            </span>
            <span className="stat-sub">
              {scoreAccuracyLabel}
              {result.endedEarly ? ' · Ended early' : ''}
            </span>
          </div>
          <div className="stat-cell">
            <span className="stat-label">Time taken</span>
            <span className="stat-value">{formatDuration(result.elapsedSeconds)}</span>
            <span className="stat-sub">{result.config.label || 'Quiz session'}</span>
          </div>
          <div className="stat-cell">
            <span className="stat-label">Wrong</span>
            <span className="stat-value">{result.wrongCount}</span>
            <span className="stat-sub">No negative marks</span>
          </div>
          <div className="stat-cell">
            <span className="stat-label">{untriedCount > 0 ? 'Not tried' : 'Skipped'}</span>
            <span className="stat-value">{untriedCount > 0 ? untriedCount : result.skippedCount}</span>
            <span className="stat-sub">
              {untriedCount > 0 && result.skippedCount > 0
                ? `${result.skippedCount} skipped · not counted wrong`
                : 'Not counted wrong'}
            </span>
          </div>
        </div>

        <section className="flat-section stack-md" aria-label="Question outcome grid">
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
              const sym = it.correct ? '✓' : it.untried ? '·' : it.skipped ? '—' : '×';
              const statusLabel = it.correct ? 'Correct' : it.untried ? 'Not tried' : it.skipped ? 'Skipped' : 'Wrong';
              return (
                <a
                  key={it.question.id}
                  className={`result-square ${cls}`}
                  href={`#review-${it.question.id}`}
                  aria-label={`Question ${idx + 1}: ${statusLabel}`}
                >
                  <span aria-hidden="true">{sym}</span>
                </a>
              );
            })}
          </div>

          <hr className="divider" />

          <div className="btn-row btn-row-stack-mobile">
            {wrongIds.length > 0 && (
              <button
                type="button"
                className="btn btn-primary"
                disabled={retrying}
                onClick={handleRetryWrong}
              >
                {retrying ? 'Preparing…' : `Retry wrong answers (${wrongIds.length})`}
              </button>
            )}
            <Link
              className={`btn ${wrongIds.length === 0 ? 'btn-primary' : 'btn-secondary'}`}
              to="/quiz"
            >
              New quiz
            </Link>
            <Link className="btn btn-secondary" to="/progress">
              View progress
            </Link>
          </div>
        </section>

        <section className="stack-md" aria-label="Review answers">
          <div className="col-gap-sm">
            <div className="panel-heading-bar is-flush">
              <h2 className="section-title">Review wrong answers</h2>
              <span className="meta-mono tabular">{visibleItems.length} shown</span>
            </div>
            <SegmentedControl<ReviewFilter>
              mode="toggle"
              ariaLabel="Review filter"
              options={[
                { value: 'WRONG', label: `Wrong (${result.wrongCount})` },
                {
                  value: 'ALL_MISSED',
                  label:
                    untriedCount > 0
                      ? `Wrong + Not tried (${result.wrongCount + notTriedTotal})`
                      : `Wrong + Skipped (${result.wrongCount + result.skippedCount})`,
                },
                { value: 'ALL', label: `All (${result.total})` },
              ]}
              value={reviewFilter}
              onChange={setReviewFilter}
            />
          </div>

          {visibleItems.length === 0 ? (
            <div className="state-box">
              <h3 className="state-title">
                {reviewFilter === 'WRONG' ? 'No wrong answers in this session' : 'Nothing to display'}
              </h3>
              <p className="state-copy mb-0">
                {notTriedTotal > 0 && reviewFilter === 'WRONG'
                  ? 'Unanswered and skipped questions are not counted as wrong. Switch the filter above to inspect them.'
                  : 'Every question in this filter was answered correctly with exact match.'}
              </p>
            </div>
          ) : (
            <div className="review-list">
              {visibleItems.map((it) => {
                const q = it.question;
                const qNum = result.items.indexOf(it) + 1;
                const isWrongItem = !it.correct && !it.skipped && !it.untried;
                const status = it.correct
                  ? 'Correct ✓'
                  : it.untried
                    ? 'Not tried ·'
                    : it.skipped
                      ? 'Skipped —'
                      : 'Wrong ×';

                return (
                  <article key={q.id} id={`review-${q.id}`} className={`review-card${isWrongItem ? ' is-wrong' : ''}`}>
                    <div className="review-card-head">
                      <div className="meta-line">
                        <span className="meta-mono is-strong">Q{String(qNum).padStart(2, '0')}</span>
                        <span className="meta-sep" aria-hidden="true">
                          ·
                        </span>
                        <span>{q.topic}</span>
                        <span className="meta-sep" aria-hidden="true">
                          ·
                        </span>
                        <span>{q.type}</span>
                      </div>
                      <span className={`meta-mono is-lg ${isWrongItem ? 'is-wrong' : 'is-strong'}`}>{status}</span>
                    </div>
                    <p className="copy-stem-sm">
                      <RichText text={q.stem} />
                    </p>
                    <div className="review-answer-compare">
                      <div className="compare-box">
                        <span className="compare-box-label">Your selection</span>
                        <span>{it.untried ? 'Not tried' : <ChoiceList indexes={it.selected} options={q.options} />}</span>
                      </div>
                      <div className="compare-box">
                        <span className="compare-box-label">Correct answer</span>
                        <span>
                          <strong>
                            <ChoiceList indexes={q.correct} options={q.options} />
                          </strong>
                        </span>
                      </div>
                    </div>
                    <p className="explanation-body is-tight">
                      <RichText text={q.explanation} />
                    </p>
                    <div className="review-source-line">Source: {q.sourceHint}</div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    );
  }

  return (
    <Layout
      footerLinks={[
        { label: 'Home', to: '/' },
        { label: 'Quiz setup', to: '/quiz' },
        { label: 'Progress', to: '/progress' },
      ]}
    >
      <div className="page-head illustrated-head">
        <span className="kicker">Results</span>
        <h1 className="page-title">Quiz results</h1>
        <p className="page-subtitle">Review exact-match grading, outcomes, and explanations.</p>
        {result && !loading && !error && (
          <Illustration name="online-test" hideOnMobile maxWidthDesktop={180} className="illustration-heading" />
        )}
      </div>
      {body}
    </Layout>
  );
}
