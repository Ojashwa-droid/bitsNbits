import { Fragment, useCallback, useEffect, useState, type CSSProperties } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getDashboardData, getProgress, resetProgress, startQuiz } from '../api';
import { getUrlStateOverride } from '../api/client';
import { Layout } from '../components/Layout';
import { PageTransitionLink as Link, usePageNavigate } from '../components/PageTransition';
import { RichText } from '../components/RichText';
import { SegmentedControl } from '../components/SegmentedControl';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import type { AccuracyDayPoint, ProgressResponse } from '../types';
import { optionLetter } from '../utils/format';

type ProgressTab = 'topics' | 'mistakes' | 'recall';

function ChoiceList({ indexes, options }: { indexes: number[]; options: string[] }) {
  if (!indexes || indexes.length === 0) return <>None</>;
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

export function ProgressPage() {
  useDocumentTitle('Progress | bitsNbits');
  const navigate = usePageNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const tabParam = searchParams.get('tab');
  const activeTab: ProgressTab = tabParam === 'mistakes' ? 'mistakes' : tabParam === 'recall' ? 'recall' : 'topics';

  const [subjectFilter, setSubjectFilter] = useState('ALL');
  const [data, setData] = useState<ProgressResponse | null>(null);
  const [dailySeries, setDailySeries] = useState<AccuracyDayPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [drilling, setDrilling] = useState(false);
  const [launchingId, setLaunchingId] = useState<string | null>(null);

  const stateParam = searchParams.get('state') || '';

  const loadProgress = useCallback(async (subj: string) => {
    setLoading(true);
    setError(null);
    try {
      const [res, dash] = await Promise.all([getProgress(subj), getDashboardData()]);
      setData(res);
      setDailySeries(dash.accuracy30Days.slice(-14));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong while computing topic accuracy.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProgress(subjectFilter);
  }, [loadProgress, subjectFilter, stateParam]);

  useEffect(() => {
    if (activeTab !== 'mistakes' || loading || !data || window.location.hash !== '#panel-mistakes') return;
    const panel = document.getElementById('panel-mistakes');
    if (!panel) return;
    const frame = window.requestAnimationFrame(() => {
      panel.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
        block: 'start',
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [activeTab, data, loading]);

  const handleTabChange = (nextTab: ProgressTab) => {
    if (nextTab === activeTab) return;
    const next = new URLSearchParams(searchParams);
    if (nextTab === 'topics') next.delete('tab');
    else next.set('tab', nextTab);
    setSearchParams(next, { replace: true });
  };

  const handleRetry = () => {
    if (getUrlStateOverride() === 'error') {
      const next = new URLSearchParams(searchParams);
      next.delete('state');
      setSearchParams(next, { replace: true });
      return;
    }
    loadProgress(subjectFilter);
  };

  const handleResetConfirm = async () => {
    setResetting(true);
    try {
      await resetProgress();
      setConfirmResetOpen(false);
      await loadProgress(subjectFilter);
    } finally {
      setResetting(false);
    }
  };

  const handleDrillMistakes = async () => {
    if (!data || data.mistakes.length === 0 || drilling) return;
    setDrilling(true);
    try {
      await startQuiz({
        questionIds: data.mistakes.map((m) => m.question.id),
        subject: subjectFilter,
        topic: 'ALL',
        type: 'MIXED',
        label: 'Mistakes drill',
      });
      navigate('/quiz/session');
    } catch {
      setDrilling(false);
    }
  };

  const handleLaunchQuestion = async (questionId: string, label: string) => {
    if (launchingId) return;
    setLaunchingId(questionId);
    try {
      await startQuiz({
        questionIds: [questionId],
        subject: 'ALL',
        topic: 'ALL',
        type: 'MIXED',
        label,
      });
      navigate('/quiz/session');
    } catch {
      setLaunchingId(null);
    }
  };

  const mistakesCount = data ? data.mistakes.length : 0;
  const totalRecallCount = data ? data.recallGroups.reduce((sum, g) => sum + g.total, 0) : 0;

  return (
    <Layout
      footerLinks={[
        { label: 'Home', to: '/' },
        { label: 'Upload', to: '/upload' },
        { label: 'Quiz', to: '/quiz' },
      ]}
    >
      <div className="page-head">
        <span className="kicker">Analytics</span>
        <h1 className="page-title">Progress</h1>
        <p className="page-subtitle">Topics ordered weakest first, active mistakes, and the recall map.</p>
      </div>

      {loading ? (
        <LoadingState label="Loading topic progress…" rows={4} />
      ) : error ? (
        <ErrorState title="Unable to load topic progress" copy={error} onRetry={handleRetry} />
      ) : !data || data.subjects.length === 0 ? (
        <EmptyState
          title="No progress recorded yet"
          copy="Upload study notes or finish a DBMS quiz to populate accuracy bars ordered weakest first."
          to="/quiz"
          ctaLabel="Start a quiz"
          secondaryTo="/upload"
          secondaryLabel="Upload notes"
        />
      ) : (
        <div className="stack-lg">
          <div className="view-tabs" role="tablist" aria-label="Progress views">
            <button
              type="button"
              className="view-tab"
              role="tab"
              id="tab-topics"
              aria-controls="panel-topics"
              aria-selected={activeTab === 'topics'}
              onClick={() => handleTabChange('topics')}
            >
              Topics
            </button>
            <button
              type="button"
              className="view-tab"
              role="tab"
              id="tab-mistakes"
              aria-controls="panel-mistakes"
              aria-selected={activeTab === 'mistakes'}
              onClick={() => handleTabChange('mistakes')}
            >
              <span>Mistakes</span>
              <span className="view-tab-count">{mistakesCount}</span>
            </button>
            <button
              type="button"
              className="view-tab"
              role="tab"
              id="tab-recall"
              aria-controls="panel-recall"
              aria-selected={activeTab === 'recall'}
              onClick={() => handleTabChange('recall')}
            >
              <span>Recall map</span>
              <span className="view-tab-count">{totalRecallCount}</span>
            </button>
          </div>

          <SegmentedControl
            mode="toggle"
            ariaLabel="Filter progress by subject"
            options={[
              { value: 'ALL', label: 'All subjects' },
              ...data.subjects.map((s) => ({ value: s.code, label: s.code, count: s.count })),
            ]}
            value={subjectFilter}
            onChange={(val) => {
              setSubjectFilter(val);
              setConfirmResetOpen(false);
            }}
          />

          {activeTab === 'topics' && (
            <div id="panel-topics" role="tabpanel" aria-labelledby="tab-topics" className="stack-xl">
              {data.topics.length === 0 ? (
                <EmptyState
                  title={subjectFilter === 'ALL' ? 'No topics recorded yet' : `No topics in ${subjectFilter} yet`}
                  copy={`Upload study notes for ${subjectFilter === 'ALL' ? 'a subject' : subjectFilter} to generate questions and begin tracking accuracy.`}
                  to={subjectFilter === 'ALL' ? '/upload' : `/upload?subject=${encodeURIComponent(subjectFilter)}`}
                  ctaLabel={subjectFilter === 'ALL' ? 'Upload notes' : `Upload ${subjectFilter} notes`}
                  secondaryTo="/progress"
                  secondaryLabel="View all subjects"
                />
              ) : (
                <>
                  <div className="stats-strip cols-3">
                    <div className="stat-cell">
                      <span className="stat-label">Overall accuracy</span>
                      <span className="stat-value">
                        {data.overall.accuracy === null ? 'N/A' : `${data.overall.accuracy}%`}
                      </span>
                      <span className="stat-sub">
                        {data.overall.correct} of {data.overall.answered} graded
                      </span>
                    </div>
                    <div className="stat-cell">
                      <span className="stat-label">Topics practised</span>
                      <span className="stat-value">
                        {data.topics.filter((t) => t.answered > 0).length} / {data.topics.length}
                      </span>
                      <span className="stat-sub">Weakest ranked at top</span>
                    </div>
                    <div className="stat-cell">
                      <span className="stat-label">Reported items</span>
                      <span className="stat-value">{data.overall.reportsCount}</span>
                      <span className="stat-sub">Flagged locally</span>
                    </div>
                  </div>

                  {dailySeries.length > 0 && (
                    <section className="daily-bars-card" aria-label="Daily correct and wrong answers (last 14 days)">
                      <div className="panel-heading-bar is-compact">
                        <h2 className="section-title">Daily correct &amp; wrong (14 days)</h2>
                        <span className="meta-mono is-sm">Solid = Correct · Hatched = Wrong</span>
                      </div>
                      <div className="daily-bars-grid">
                        {(() => {
                          const maxTotal = Math.max(1, ...dailySeries.map((d) => d.count));
                          return dailySeries.map((d) => {
                            const wrongCount = Math.max(0, d.count - d.correct);
                            const correctPct = Math.round((d.correct / maxTotal) * 100);
                            const wrongPct = Math.round((wrongCount / maxTotal) * 100);
                            const label = `${d.label}: ${d.correct} correct, ${wrongCount} wrong`;
                            return (
                              <div key={d.dateKey} className="daily-bar-col" title={label} aria-label={label}>
                                <div className="daily-bar-stack" aria-hidden="true">
                                  {wrongCount > 0 && (
                                    <span className="daily-bar-wrong" style={{ height: `${wrongPct}%` }} />
                                  )}
                                  {d.correct > 0 && (
                                    <span className="daily-bar-correct" style={{ height: `${correctPct}%` }} />
                                  )}
                                </div>
                                <span className="daily-bar-day">{d.shortLabel.split(' ').slice(-1)[0]}</span>
                              </div>
                            );
                          });
                        })()}
                      </div>
                    </section>
                  )}

                  <section className="stack-md reveal" aria-label="Topics ordered weakest first">
                    <div className="panel-heading-bar is-rule-free">
                      <h2 className="section-title">Topics (weakest first)</h2>
                      <span className="meta-mono is-sm">Hatched = Weak · Solid = Strong</span>
                    </div>
                    <div className="topic-bar-list">
                      {data.topics.map((t) => {
                        const hasAttempts = t.accuracy !== null;
                        const pct = t.accuracy ?? 0;
                        let statusLabel = 'No attempts yet';
                        let fillClass = '';
                        let isWeak = false;
                        if (hasAttempts) {
                          if (pct < 50) {
                            statusLabel = 'Weak (<50%)';
                            fillClass = ' is-weak';
                            isWeak = true;
                          } else if (pct < 80) {
                            statusLabel = 'Needs revision';
                            fillClass = ' is-mid';
                          } else {
                            statusLabel = 'Strong';
                          }
                        }
                        const barStyle = { '--progress': String(pct / 100) } as CSSProperties;

                        return (
                          <div key={`${t.subject}::${t.topic}`} className="topic-bar-row">
                            <div>
                              <div className="topic-name">{t.topic}</div>
                              <div className="topic-meta">
                                {t.subject} · {t.questionCount} in bank
                                {hasAttempts ? ` · ${t.correct}/${t.answered} correct` : ''}
                              </div>
                            </div>
                            <div className="bar-track-wrap">
                              <div
                                className="bar-track"
                                role="progressbar"
                                aria-valuemin={0}
                                aria-valuemax={100}
                                aria-valuenow={pct}
                                aria-label={`${t.topic} accuracy`}
                              >
                                <div className={`bar-fill${fillClass}`} style={barStyle} />
                              </div>
                              <div className="bar-caption-row">
                                <span className={isWeak ? 'bar-status-weak' : undefined}>{statusLabel}</span>
                                <span>{hasAttempts ? `${pct}%` : 'N/A'}</span>
                              </div>
                            </div>
                            <div>
                              <Link
                                className="btn btn-secondary btn-sm"
                                to={`/quiz?subject=${encodeURIComponent(t.subject)}&topic=${encodeURIComponent(t.topic)}`}
                              >
                                Practise
                              </Link>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>

                  <hr className="divider" />

                  {confirmResetOpen ? (
                    <div className="confirm-strip" role="alert">
                      <p className="copy-body">
                        <strong>Reset local practice history?</strong> This clears attempt accuracy, last quiz results,
                        and reported items. Your questions and uploaded notes stay intact.
                      </p>
                      <div className="btn-row">
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          disabled={resetting}
                          onClick={handleResetConfirm}
                        >
                          {resetting ? 'Resetting…' : 'Yes, reset history'}
                        </button>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmResetOpen(false)}>
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="row-between">
                      <span className="copy-muted">Want to start fresh on DBMS topics?</span>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() => setConfirmResetOpen(true)}
                      >
                        Reset practice history
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {activeTab === 'mistakes' && (
            <section
              id="panel-mistakes"
              role="tabpanel"
              aria-labelledby="tab-mistakes"
              className="stack-md reveal"
              aria-label="Questions whose latest attempt was wrong"
            >
              {data.mistakes.length === 0 ? (
                <EmptyState
                  title={subjectFilter === 'ALL' ? 'No active mistakes' : `No active mistakes in ${subjectFilter}`}
                  copy="Questions appear here when your latest answer is wrong. Once you answer a question correctly, it leaves this list automatically."
                  to="/quiz"
                  ctaLabel="Start a quiz"
                  secondaryTo="/"
                  secondaryLabel="Back to Home"
                />
              ) : (
                <>
                  <div className="row-between">
                    <div className="stack-sm">
                      <h2 className="section-title">Latest wrong answers ({data.mistakes.length})</h2>
                      <p className="copy-muted">Answer a question correctly to remove it from this list automatically.</p>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={drilling}
                      onClick={handleDrillMistakes}
                    >
                      {drilling ? 'Preparing…' : `Drill these (${data.mistakes.length})`}
                    </button>
                  </div>
                  <div className="review-list">
                    {data.mistakes.map((entry) => {
                      const q = entry.question;
                      return (
                        <article key={q.id} className="review-card is-wrong">
                          <div className="review-card-head">
                            <div className="meta-line">
                              <span className="meta-mono is-strong">{q.subject}</span>
                              <span className="meta-sep" aria-hidden="true">
                                ·
                              </span>
                              <span>{q.topic}</span>
                              <span className="meta-sep" aria-hidden="true">
                                ·
                              </span>
                              <span>{q.type}</span>
                            </div>
                            <span className="meta-mono is-lg is-wrong">Wrong ×</span>
                          </div>
                          <p className="copy-stem-sm">
                            <RichText text={q.stem} />
                          </p>
                          <div className="review-answer-compare">
                            <div className="compare-box">
                              <span className="compare-box-label">My answer</span>
                              <span>
                                <ChoiceList indexes={entry.selected} options={q.options} />
                              </span>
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
                </>
              )}
            </section>
          )}

          {activeTab === 'recall' && (
            <section
              id="panel-recall"
              role="tabpanel"
              aria-labelledby="tab-recall"
              className="flat-section stack-md reveal"
              aria-label="Recall map"
            >
              {data.recallGroups.length === 0 ? (
                <EmptyState
                  title={subjectFilter === 'ALL' ? 'No questions yet' : `No questions in ${subjectFilter} yet`}
                  copy="Upload study notes to populate this recall map and open any question in the Quiz tab."
                  to={subjectFilter === 'ALL' ? '/upload' : `/upload?subject=${encodeURIComponent(subjectFilter)}`}
                  ctaLabel={subjectFilter === 'ALL' ? 'Upload notes' : `Upload ${subjectFilter} notes`}
                />
              ) : (
                <>
                  <div className="panel-heading-bar is-compact">
                    <h2 className="section-title">Recall map</h2>
                    <span className="meta-mono is-sm tabular">Tap any square to practise</span>
                  </div>
                  <div className="recall-legend" aria-label="Legend">
                    <span className="recall-legend-item">
                      <span className="recall-swatch is-correct" aria-hidden="true" />
                      Solid = Correct
                    </span>
                    <span className="recall-legend-item">
                      <span className="recall-swatch is-wrong" aria-hidden="true" />
                      Hatched = Wrong
                    </span>
                    <span className="recall-legend-item">
                      <span className="recall-swatch" aria-hidden="true" />
                      Outlined = Not tried
                    </span>
                  </div>
                  <div className="stack-md">
                    {data.recallGroups.map((group) => (
                      <div key={group.code} className="recall-group">
                        <div className="recall-group-head">
                          <span className="recall-group-name">{group.shortName}</span>
                          <span className="recall-group-count">
                            {group.correctCount}/{group.total} correct
                          </span>
                        </div>
                        <div className="recall-grid">
                          {group.items.map((it) => {
                            const statusText =
                              it.status === 'correct' ? 'Correct' : it.status === 'wrong' ? 'Wrong' : 'Not tried';
                            const label = `${group.shortName} question ${it.indexInSubject}, ${it.topic}: ${statusText}. Click to practise in Quiz.`;
                            const symbol =
                              it.status === 'correct' ? '✓' : it.status === 'wrong' ? '×' : String(it.indexInSubject);
                            const tileCls =
                              it.status === 'correct'
                                ? 'recall-tile is-correct'
                                : it.status === 'wrong'
                                  ? 'recall-tile is-wrong'
                                  : 'recall-tile';

                            return (
                              <button
                                key={it.id}
                                type="button"
                                className="recall-cell-btn"
                                disabled={launchingId === it.id}
                                aria-label={label}
                                title={label}
                                onClick={() =>
                                  handleLaunchQuestion(it.id, `${group.shortName} Q${it.indexInSubject} · ${it.topic}`)
                                }
                              >
                                <span className={tileCls} aria-hidden="true">
                                  <span className="recall-tile-fill" />
                                  <span className="recall-tile-label">{symbol}</span>
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                  {data.emptySubjects.length > 0 && (
                    <p className="recall-empty-note">
                      No questions yet: {data.emptySubjects.map((s) => s.shortName).join(', ')} ·{' '}
                      <Link className="recall-empty-link" to="/upload">
                        Upload
                      </Link>
                    </p>
                  )}
                </>
              )}
            </section>
          )}
        </div>
      )}
    </Layout>
  );
}
