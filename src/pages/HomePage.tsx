import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getDashboardData } from '../api';
import { getUrlStateOverride } from '../api/client';
import { AccuracyBarList, type AccuracyBarItem } from '../components/charts/AccuracyBarList';
import { AccuracyLineChart } from '../components/charts/AccuracyLineChart';
import { ActivityGrid } from '../components/charts/ActivityGrid';
import { TodaySquares } from '../components/charts/TodaySquares';
import { Layout } from '../components/Layout';
import { ErrorState, LoadingState } from '../components/StateViews';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import type { DashboardData } from '../types';

export function HomePage() {
  useDocumentTitle('bitsNbits — GATE CSE Practice Dashboard');
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.body.classList.add('home-page');
    return () => {
      document.body.classList.remove('home-page');
    };
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const next = await getDashboardData();
      setData(next);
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
          <Link className="btn" to="/upload">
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

  const todayAnswered = data?.todayGoal.answered ?? 0;
  const todayTarget = data?.todayGoal.target ?? 20;
  const streakDays = data?.summary.currentStreak ?? 0;

  return (
    <Layout
      homeMode
      footerLinks={[
        { label: 'Upload', to: '/upload' },
        { label: 'Quiz', to: '/quiz' },
        { label: 'Progress', to: '/progress' },
      ]}
    >
      <section className="tgg-hero" aria-label="Welcome to bitsNbits">
        <div className="tgg-hero-inner">
          <div className="tgg-hero-badge">
            <span className="tgg-badge-kicker">RECALL PRACTICE · ANY FIELD</span>
            <span className="tgg-badge-stat">
              {todayAnswered} / {todayTarget} TODAY · {streakDays}D STREAK
            </span>
          </div>

          <h1 className="tgg-hero-title">
            Everything you need for{' '}
            <span className="tgg-hero-accent">your own notes,</span>{' '}
            <span className="tgg-hero-word">ORGANIZED</span>
          </h1>

          <p className="tgg-hero-sub">
            Turn handwritten scans, lecture slides, and PDFs into MCQ &amp; MSQ practice, daily recall squares,
            and weak-topic drills—in one focused workspace.
          </p>

          <div className="tgg-hero-actions">
            <Link className="btn tgg-btn-light" to="/quiz">
              Start practising →
            </Link>
            <Link className="btn tgg-btn-ghost" to="/upload">
              Upload notes
            </Link>
          </div>

          <a className="tgg-hero-jump" href="#today-dashboard">
            OR CHECK YOUR DAILY PROGRESS ↓
          </a>
        </div>
      </section>

      <section className="tgg-guide" aria-label="How bitsNbits works">
        <div className="tgg-guide-copy">
          <p className="tgg-guide-lead">
            bitsNbits is not a static question bank. It is where your own study notes become active recall.
          </p>

          <ol className="tgg-steps">
            <li className="tgg-step">
              <span className="tgg-step-num">1</span>
              <div>
                <strong>Upload your notes.</strong> Add handwritten pages, rough notes, or lecture PDFs by subject.
              </div>
            </li>
            <li className="tgg-step">
              <span className="tgg-step-num">2</span>
              <div>
                <strong>Generate clean questions.</strong> Turn key concepts into single-select MCQ and exact-match MSQ items.
              </div>
            </li>
            <li className="tgg-step">
              <span className="tgg-step-num">3</span>
              <div>
                <strong>Practise with instant keys.</strong> Shuffled options, zero negative marking, and source-linked explanations.
              </div>
            </li>
            <li className="tgg-step">
              <span className="tgg-step-num">4</span>
              <div>
                <strong>Fill your 20 recall squares.</strong> Build a daily streak and track 30-day accuracy without clutter.
              </div>
            </li>
            <li className="tgg-step">
              <span className="tgg-step-num">5</span>
              <div>
                <strong>Drill your weak points.</strong> Spot low-accuracy topics and active mistakes, then clear them in one click.
              </div>
            </li>
          </ol>

          <div className="tgg-guide-actions">
            <Link className="btn btn-primary" to="/quiz">
              Start practising →
            </Link>
            <Link className="btn" to="/progress">
              View progress
            </Link>
          </div>
        </div>

        <div className="tgg-board" aria-label="Quick workspace jump">
          <div className="tgg-board-grid">
            <Link className="tgg-note is-violet" to="/upload">
              <span className="tgg-note-num">01</span>
              <span className="tgg-note-body">
                <strong>Upload notes</strong>
                <span>PDF, JPG, PNG · staged pipeline</span>
              </span>
              <span aria-hidden="true">→</span>
            </Link>
            <Link className="tgg-note is-paper" to="/quiz">
              <span className="tgg-note-num">02</span>
              <span className="tgg-note-body">
                <strong>Quiz setup</strong>
                <span>Filter by subject, topic &amp; MCQ/MSQ</span>
              </span>
              <span aria-hidden="true">→</span>
            </Link>
            <Link className="tgg-note is-ink" to="/progress?tab=recall">
              <span className="tgg-note-num">03</span>
              <span className="tgg-note-body">
                <strong>Recall map</strong>
                <span>Tap any square to jump straight in</span>
              </span>
              <span aria-hidden="true">→</span>
            </Link>
            <Link className="tgg-note is-red" to="/progress?tab=mistakes">
              <span className="tgg-note-num">04</span>
              <span className="tgg-note-body">
                <strong>Mistakes drill</strong>
                <span>Clear wrong answers automatically</span>
              </span>
              <span aria-hidden="true">→</span>
            </Link>
            <a className="tgg-note is-paper" href="#today-dashboard">
              <span className="tgg-note-num">05</span>
              <span className="tgg-note-body">
                <strong>Daily dashboard</strong>
                <span>20 recall squares &amp; 30-day trend</span>
              </span>
              <span aria-hidden="true">↓</span>
            </a>
          </div>
          <div className="tgg-board-foot">TAP A CARD TO JUMP IN</div>
        </div>
      </section>

      <div id="today-dashboard" className="tgg-dash-anchor">
        {content}
      </div>
    </Layout>
  );
}
