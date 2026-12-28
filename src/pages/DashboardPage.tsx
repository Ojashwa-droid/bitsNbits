import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getDashboardData, getUnfinishedQuiz } from '../api';
import { getUrlStateOverride } from '../api/client';
import { AccuracyBarList, type AccuracyBarItem } from '../components/charts/AccuracyBarList';
import { AccuracyLineChart } from '../components/charts/AccuracyLineChart';
import { ActivityGrid } from '../components/charts/ActivityGrid';
import { TodaySquares } from '../components/charts/TodaySquares';
import { Layout } from '../components/Layout';
import { PageTransitionLink as Link } from '../components/PageTransition';
import { ErrorState, LoadingState } from '../components/StateViews';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import type { DashboardData, UnfinishedQuizSummary } from '../types';

export function DashboardPage() {
  useDocumentTitle('Dashboard — bitsNbits');
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState<DashboardData | null>(null);
  const [unfinished, setUnfinished] = useState<UnfinishedQuizSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
    content = <LoadingState label="Loading practice dashboard…" rows={3} />;
  } else if (error) {
    content = <ErrorState title="Could not load dashboard" copy={error} onRetry={handleRetry} />;
  } else if (!data || !data.hasHistory) {
    content = (
      <section className="dash-empty" aria-label="No practice history">
        <p className="dash-empty-text">
          No practice history yet. Upload your notes or start a quiz to see your daily goal, streak, and accuracy trend
          on bitsNbits.
        </p>
        <div className="btn-row btn-row-stack-mobile">
          <Link className="btn btn-primary" to="/quiz">
            Start practising
          </Link>
          <Link className="btn btn-secondary" to="/upload">
            Upload notes
          </Link>
        </div>
      </section>
    );
  } else {
    const subjectItems: AccuracyBarItem[] = data.subjectBars.map((sub) => ({
      key: sub.code,
      label: sub.shortName,
      accuracy: sub.accuracy,
      subText:
        sub.questionCount === 0 ? (
          <>
            0 questions ·{' '}
            <Link className="recall-empty-link" to={`/upload?subject=${encodeURIComponent(sub.code)}`}>
              Upload
            </Link>
          </>
        ) : (
          `${sub.correct}/${sub.answered} correct · ${sub.questionCount} in bank`
        ),
    }));

    const weakestItems: AccuracyBarItem[] = data.weakestTopics.map((topic) => ({
      key: `${topic.subject}::${topic.topic}`,
      label: topic.topic,
      accuracy: topic.accuracy,
      subText: `${topic.subject} · ${topic.correct}/${topic.answered} correct`,
      to: `/quiz?subject=${encodeURIComponent(topic.subject)}&topic=${encodeURIComponent(topic.topic)}`,
    }));

    content = (
      <div className="dash-shell">
        {unfinished && (
          <section className="home-resume-banner" aria-label="Continue where you left off">
            <div className="home-resume-info">
              <div className="home-resume-title">Continue where you left off</div>
              <div className="home-resume-sub">
                {unfinished.label} · Question {unfinished.currentQuestionNumber} of {unfinished.total}
              </div>
            </div>
            <div className="home-resume-actions">
              <Link className="btn btn-primary btn-sm" to="/quiz/session">
                Resume quiz
              </Link>
            </div>
          </section>
        )}

        <TodaySquares
          todayGoal={data.todayGoal}
          currentStreak={data.summary.currentStreak}
          accuracyThisWeek={data.summary.accuracyThisWeek}
        />

        <div className="dash-columns">
          <div className="dash-col">
            <ActivityGrid cells={data.activityGrid} months={data.activityMonths} />
            <AccuracyLineChart series={data.accuracy30Days} />
          </div>

          <div className="dash-col dash-col-side">
            <section className="dash-block" aria-label="Accuracy by subject">
              <div className="dash-section-head">
                <h2 className="dash-section-title">By subject</h2>
                <Link className="recall-empty-link meta-mono is-sm" to="/progress?tab=recall">
                  Recall map
                </Link>
              </div>
              <AccuracyBarList items={subjectItems} />
            </section>

            <section className="dash-block dash-block-ruled" aria-label="Weakest three topics">
              <div className="dash-section-head">
                <h2 className="dash-section-title">Weakest topics</h2>
                <Link className="recall-empty-link meta-mono is-sm" to="/progress">
                  All topics
                </Link>
              </div>
              {weakestItems.length > 0 ? (
                <AccuracyBarList items={weakestItems} />
              ) : (
                <p className="copy-muted">Answer a few questions to rank your weakest topics.</p>
              )}
            </section>
          </div>
        </div>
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
      <div className="page-head">
        <span className="kicker">Analytics</span>
        <h1 className="page-title">Dashboard</h1>
        <p className="page-subtitle">Daily 20-question target, activity grid, 30-day accuracy, and weakest topics.</p>
      </div>
      {content}
    </Layout>
  );
}
