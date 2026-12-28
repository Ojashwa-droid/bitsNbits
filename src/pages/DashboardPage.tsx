import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getDashboardData, getUnfinishedQuiz } from '../api';
import { getUrlStateOverride } from '../api/client';
import { AccuracyBarList, type AccuracyBarItem } from '../components/charts/AccuracyBarList';
import { ActivityGrid } from '../components/charts/ActivityGrid';
import { DashboardProgressTrends } from '../components/charts/DashboardProgressTrends';
import { TodaySquares } from '../components/charts/TodaySquares';
import { Layout } from '../components/Layout';
import { PageTransitionLink as Link } from '../components/PageTransition';
import { ErrorState, LoadingState } from '../components/StateViews';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import type { DashboardData, UnfinishedQuizSummary } from '../types';

export function DashboardPage() {
  useDocumentTitle('Dashboard | bitsNbits');
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState<DashboardData | null>(null);
  const [unfinished, setUnfinished] = useState<UnfinishedQuizSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showEmptySubjects, setShowEmptySubjects] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [next, unf] = await Promise.all([getDashboardData(), getUnfinishedQuiz()]);
      setData(next);
      setUnfinished(unf);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to read your practice history.');
    } finally {
      setLoading(false);
    }
  }, []);

  const stateParam = searchParams.get('state') || '';
  useEffect(() => {
    load();
  }, [load, stateParam]);

  const handleRetry = () => {
    if (getUrlStateOverride() === 'error') {
      const next = new URLSearchParams(searchParams);
      next.delete('state');
      setSearchParams(next, { replace: true });
      return;
    }
    load();
  };

  let content = null;
  if (loading) {
    content = <LoadingState label="Loading practice dashboard…" rows={4} />;
  } else if (error) {
    content = <ErrorState title="Could not load dashboard" copy={error} onRetry={handleRetry} />;
  } else if (data) {
    const dashboard = data.personal;
    const hasQuestions = dashboard.questionBankCount > 0;
    const hasHistory = dashboard.hasHistory;
    const subjectItems: AccuracyBarItem[] = dashboard.subjectBars
      .filter((subject) => subject.questionCount > 0)
      .map((subject) => ({
        key: subject.code,
        label: subject.name,
        accuracy: subject.accuracy,
        subText: `${subject.correct}/${subject.answered} first attempts correct · ${subject.questionCount} in bank`,
      }));

    const emptySubjects = dashboard.subjectBars.filter((subject) => subject.questionCount === 0);
    const weakestItems: AccuracyBarItem[] = dashboard.weakestTopics.map((topic) => ({
      key: `${topic.subject}::${topic.topic}`,
      label: topic.topic,
      accuracy: topic.accuracy,
      subText: `${topic.correct}/${topic.answered} first answers correct · ${topic.subject}`,
      to: `/quiz?mode=weak&subject=${encodeURIComponent(topic.subject)}&topic=${encodeURIComponent(topic.topic)}&count=10`,
    }));
    const weakestTopic = dashboard.weakestTopics[0];
    const reviseLink = weakestTopic
      ? `/quiz?mode=weak&subject=${encodeURIComponent(weakestTopic.subject)}&topic=${encodeURIComponent(weakestTopic.topic)}&count=10`
      : null;
    const weakestContent = weakestItems.length > 0 ? (
      <AccuracyBarList items={weakestItems} />
    ) : dashboard.topicsInProgress.length > 0 ? (
      <div className="dashboard-topic-progress-list">
        <p className="dashboard-topic-progress-intro">Closest to being ranked</p>
        {dashboard.topicsInProgress.map((topic) => {
          const progress = Math.min(100, (topic.answered / 5) * 100);
          const to = `/quiz?mode=weak&subject=${encodeURIComponent(topic.subject)}&topic=${encodeURIComponent(topic.topic)}&count=10`;
          return (
            <Link className="dashboard-topic-progress-row" key={`${topic.subject}::${topic.topic}`} to={to}>
              <span className="dashboard-topic-progress-heading">
                <span className="dashboard-topic-progress-name">{topic.topic}</span>
                <span className="dashboard-topic-progress-count">{topic.answered} of 5 attempted</span>
              </span>
              <span
                className="dashboard-topic-progress-track"
                role="progressbar"
                aria-label={`${topic.topic}: ${topic.answered} of 5 questions attempted`}
                aria-valuemin={0}
                aria-valuemax={5}
                aria-valuenow={topic.answered}
              >
                <span style={{ width: `${progress}%` }} />
              </span>
            </Link>
          );
        })}
      </div>
    ) : (
      <p className="dashboard-action-copy">Attempt 5 questions in a topic to see it ranked.</p>
    );

    content = (
      <div className="dashboard-page">
        {hasHistory && unfinished && (
          <section className="home-resume-banner dashboard-resume" aria-label="Continue where you left off">
            <div className="home-resume-info">
              <div className="home-resume-title">Continue where you left off</div>
              <div className="home-resume-sub">
                {unfinished.label} · Question {unfinished.currentQuestionNumber} of {unfinished.total}
              </div>
            </div>
            <Link className="btn btn-primary btn-sm" to="/quiz/session">
              Continue
            </Link>
          </section>
        )}

        {hasQuestions ? (
          <TodaySquares
            todayGoal={dashboard.todayGoal}
            currentStreak={dashboard.currentStreak}
            accuracyThisWeek={dashboard.accuracyThisWeek}
            compact
          />
        ) : (
          <section className="dashboard-welcome" aria-label="Welcome to bitsNbits">
            <div>
              <span className="kicker">Your notes, your practice</span>
              <h2 className="dashboard-empty-title">Add your first notes</h2>
              <p className="dashboard-action-copy">Build your question bank from your own study material.</p>
            </div>
            <Link className="btn btn-primary" to="/upload">Upload notes</Link>
          </section>
        )}

        <section className="dashboard-section" aria-labelledby="dashboard-actions-title">
          <h2 className="dashboard-section-title" id="dashboard-actions-title">Next actions</h2>
          <div className="dashboard-actions-grid">
            <article className="dashboard-action">
              <div className="dashboard-action-heading">
                <strong className="dashboard-action-count">{dashboard.mistakes.length}</strong>
                <h3>Mistakes to clear</h3>
              </div>
              {dashboard.mistakes.length > 0 && (
                <Link className="btn btn-secondary btn-sm" to="/progress?tab=mistakes#panel-mistakes">Review mistakes</Link>
              )}
            </article>

            {weakestTopic && reviseLink && (
              <article className="dashboard-action">
                <div className="dashboard-action-heading">
                  <h3>Revise next</h3>
                </div>
                  <p className="dashboard-action-focus">{weakestTopic.topic}</p>
                  <p className="dashboard-action-copy">
                    {weakestTopic.accuracy}% first-attempt accuracy · {weakestTopic.answered} questions attempted
                  </p>
                  <Link className="btn btn-secondary btn-sm" to={reviseLink}>Practise up to 10</Link>
              </article>
            )}

            {hasQuestions && (
              <article className="dashboard-action">
                <div className="dashboard-action-heading">
                  <strong className="dashboard-action-count">{dashboard.unseenQuestionCount}</strong>
                  <h3>Unseen questions</h3>
                </div>
                {dashboard.unseenQuestionCount > 0 ? (
                  <Link className="btn btn-primary btn-sm" to="/quiz?unseen=1&count=10">Practise new</Link>
                ) : (
                  <Link className="btn btn-secondary btn-sm" to="/upload">Upload notes</Link>
                )}
              </article>
            )}
          </div>
        </section>

        <div className="dashboard-paired-row">
          <section className="dashboard-section dashboard-panel" aria-labelledby="dashboard-weakest-title">
            <div className="dashboard-section-heading">
              <h2 className="dashboard-section-title" id="dashboard-weakest-title">Weakest topics</h2>
              <Link className="dashboard-text-link" to="/progress">All topics</Link>
            </div>
            {weakestContent}
          </section>

          <section className="dashboard-section dashboard-panel" aria-labelledby="dashboard-subjects-title">
            <div className="dashboard-section-heading">
              <h2 className="dashboard-section-title" id="dashboard-subjects-title">Subjects</h2>
              <Link className="dashboard-text-link" to="/progress?tab=recall">Recall map</Link>
            </div>
            {subjectItems.length > 0 ? (
              <AccuracyBarList items={subjectItems} />
            ) : (
              <p className="dashboard-action-copy">No questions are in the bank yet.</p>
            )}
            {hasQuestions && emptySubjects.length > 0 && (
              <div className="dashboard-empty-subjects">
                <button
                  type="button"
                  className="dashboard-expand-button"
                  aria-expanded={showEmptySubjects}
                  onClick={() => setShowEmptySubjects((open) => !open)}
                >
                  {showEmptySubjects ? 'Hide subjects without notes' : `Add notes for ${emptySubjects.length} more subjects`}
                  <span aria-hidden="true">{showEmptySubjects ? '−' : '+'}</span>
                </button>
                {showEmptySubjects && (
                  <ul className="dashboard-empty-subject-list">
                    {emptySubjects.map((subject) => (
                      <li key={subject.code}>
                        <Link to={`/upload?subject=${encodeURIComponent(subject.code)}`}>{subject.name}</Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </section>
        </div>

        <DashboardProgressTrends
          overall={dashboard.dailyOutcomes30Days}
          bySubject={dashboard.dailyOutcomesBySubject}
          monthly={dashboard.monthlyOutcomes12Months}
          monthlyBySubject={dashboard.monthlyOutcomesBySubject}
          subjects={dashboard.subjectBars}
        />
        <ActivityGrid cells={dashboard.activityGrid} months={dashboard.activityMonths} />
      </div>
    );
  }

  return (
    <Layout
      homeMode
      footerLinks={[
        { label: 'Home', to: '/' },
        { label: 'Upload', to: '/upload' },
        { label: 'Quiz', to: '/quiz' },
        { label: 'Progress', to: '/progress' },
      ]}
    >
      <div className="page-head dashboard-page-head">
        <h1 className="page-title">Dashboard</h1>
      </div>
      {content}
    </Layout>
  );
}
