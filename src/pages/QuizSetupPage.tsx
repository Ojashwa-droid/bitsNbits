import { useQuizMode } from '../hooks/useQuizMode';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getUrlStateOverride } from '../api/client';
import { Layout } from '../components/Layout';
import { Illustration } from '../components/Illustration';
import { PageTransitionLink as Link, usePageNavigate } from '../components/PageTransition';
import { SegmentedControl } from '../components/SegmentedControl';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import type { Question, QuestionFilterType, SubjectStats, UnfinishedQuizSummary } from '../types';

const QUIZ_TOUR_CHOICE_KEY = 'bitsnbits_quiz_tour_choice_v1';

function hasQuizTourChoice(): boolean {
  try {
    return window.localStorage.getItem(QUIZ_TOUR_CHOICE_KEY) !== null;
  } catch {
    return false;
  }
}

export function QuizSetupPage() {
  const { api: { getSubjects, getQuestions, getUnfinishedQuiz, getUnseenQuestionIds, startQuiz, finishQuiz }, base, isDemo } = useQuizMode();
  useDocumentTitle('Quiz | bitsNbits');
  const navigate = usePageNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [subjects, setSubjects] = useState<SubjectStats[]>([]);
  const [allQuestions, setAllQuestions] = useState<Question[]>([]);
  const [unseenQuestionIds, setUnseenQuestionIds] = useState<string[]>([]);
  const [unfinishedQuiz, setUnfinishedQuiz] = useState<UnfinishedQuizSummary | null>(null);
  const [isEndingQuiz, setIsEndingQuiz] = useState(false);

  const initialType = (searchParams.get('type') || 'MIXED').toUpperCase();
  const [subject, setSubject] = useState(searchParams.get('subject') || 'DBMS');
  const [topic, setTopic] = useState(searchParams.get('topic') || 'ALL');
  const [type, setType] = useState<QuestionFilterType>(
    initialType === 'MCQ' || initialType === 'MSQ' ? initialType : 'MIXED',
  );
  const [count, setCount] = useState(Number(searchParams.get('count')) || 10);
  const [secondsPerQuestion, setSecondsPerQuestion] = useState<90 | 120 | 180>(() => {
    const value = Number(searchParams.get('seconds'));
    return value === 120 || value === 180 ? value : 90;
  });
  const [weakHint, setWeakHint] = useState('');

  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState('');
  const [tourChoiceExists] = useState(hasQuizTourChoice);

  const stateParam = searchParams.get('state') || '';
  const weakMode = searchParams.get('mode') === 'weak';
  const unseenOnly = searchParams.get('unseen') === '1';
  const paramTopic = searchParams.get('topic');

  const init = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [subjectData, questions, unfinished, unseenIds] = await Promise.all([
        getSubjects(),
        getQuestions({}),
        getUnfinishedQuiz(),
        unseenOnly ? getUnseenQuestionIds() : Promise.resolve<string[] | null>(null),
      ]);
      setSubjects(subjectData.subjects);
      setAllQuestions(questions);
      setUnseenQuestionIds(unseenIds ?? []);
      setUnfinishedQuiz(unfinished);
      setIsEndingQuiz(false);

      if (questions.length > 0) {
        let nextSubject = searchParams.get('subject') || 'DBMS';
        let nextTopic = paramTopic || 'ALL';
        let nextHint = '';

        if (weakMode && !paramTopic && subjectData.weakestTopic) {
          nextSubject = subjectData.weakestTopic.subject;
          nextTopic = subjectData.weakestTopic.topic;
          nextHint = `Pre-selected weakest topic: ${nextSubject} · ${nextTopic} (${subjectData.weakestTopic.accuracy}% accuracy).`;
        } else if (weakMode && !subjectData.weakestTopic) {
          nextHint = 'No weak topics recorded yet. Start with a mixed DBMS quiz to map your baseline.';
        }

        const validSubject = subjectData.subjects.some((s) => s.code === nextSubject);
        if (!validSubject && subjectData.subjects.length > 0) {
          nextSubject = subjectData.subjects[0].code;
        }
        setSubject(nextSubject);
        setTopic(nextTopic);
        setWeakHint(nextHint);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to read question filters.');
    } finally {
      setLoading(false);
    }
  }, [weakMode, unseenOnly, paramTopic, searchParams]);

  useEffect(() => {
    init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stateParam, unseenOnly]);

  const handleRetry = () => {
    if (getUrlStateOverride() === 'error') {
      const next = new URLSearchParams(searchParams);
      next.delete('state');
      setSearchParams(next, { replace: true });
      return;
    }
    init();
  };

  const topics = useMemo(() => {
    const map = new Map<string, number>();
    for (const q of allQuestions) {
      if (subject !== 'ALL' && q.subject !== subject) continue;
      map.set(q.topic, (map.get(q.topic) || 0) + 1);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, cnt]) => ({ topic: name, count: cnt }));
  }, [allQuestions, subject]);

  const activeTopic = topic !== 'ALL' && !topics.some((t) => t.topic === topic) ? 'ALL' : topic;

  const matchingQuestions = useMemo(
    () => {
      const unseenOrder = new Map(unseenQuestionIds.map((id, index) => [id, index]));
      return allQuestions.filter((q) => {
        if (subject !== 'ALL' && q.subject !== subject) return false;
        if (activeTopic !== 'ALL' && q.topic !== activeTopic) return false;
        if (type !== 'MIXED' && q.type !== type) return false;
        if (unseenOnly && !unseenOrder.has(q.id)) return false;
        return true;
      }).sort((a, b) => (unseenOrder.get(a.id) ?? 0) - (unseenOrder.get(b.id) ?? 0));
    },
    [allQuestions, subject, activeTopic, type, unseenOnly, unseenQuestionIds],
  );

  const poolCount = matchingQuestions.length;
  const effectiveCount =
    poolCount === 0 ? 0 : count > poolCount ? poolCount : count < 1 ? Math.min(5, poolCount) : count;

  const handleEndUnfinished = async () => {
    if (isEndingQuiz) return;
    setIsEndingQuiz(true);
    try {
      await finishQuiz();
      navigate(`${base}/results`);
    } catch {
      setIsEndingQuiz(false);
      setUnfinishedQuiz(null);
    }
  };

  const handleStart = async (withTour = false) => {
    if (effectiveCount === 0 || starting) return;
    setStartError('');
    setStarting(true);
    try {
      await startQuiz({
        ...(unseenOnly ? { questionIds: matchingQuestions.slice(0, effectiveCount).map((question) => question.id) } : {}),
        subject,
        topic: activeTopic,
        type,
        count: effectiveCount,
        secondsPerQuestion,
        label: `${subject} · ${activeTopic === 'ALL' ? 'All topics' : activeTopic}`,
      });
      const params = new URLSearchParams();
      if (withTour) params.set('tour', '1');
      params.set('transition', 'quiz-start-motion');
      const query = params.toString();
      navigate(`${base}/session${query ? `?${query}` : ''}`);
    } catch (err) {
      setStartError(err instanceof Error ? err.message : 'Unable to start quiz.');
      setStarting(false);
    }
  };

  const countChoices = [5, 8, 10, 12];
  const countOptions = [
    ...countChoices.map((num) => ({
      value: String(num),
      label: String(num),
      disabled: poolCount < num,
    })),
    {
      value: String(poolCount),
      label: `All (${poolCount})`,
      disabled: poolCount === 0,
    },
  ];

  // Deduplicate if poolCount equals one of [5,8,10,12]
  const seenValues = new Set<string>();
  const uniqueCountOptions = countOptions.filter((opt) => {
    if (seenValues.has(opt.value)) return false;
    seenValues.add(opt.value);
    return true;
  });

  const savedParts: string[] = [];
  if (unfinishedQuiz) {
    if (unfinishedQuiz.answeredCount > 0) savedParts.push(`${unfinishedQuiz.answeredCount} answered`);
    if (unfinishedQuiz.skippedCount > 0) savedParts.push(`${unfinishedQuiz.skippedCount} skipped`);
    if (savedParts.length === 0) savedParts.push('No answers submitted yet');
  }

  const handleUnseenChange = (checked: boolean) => {
    const next = new URLSearchParams(searchParams);
    if (checked) {
      next.set('unseen', '1');
      next.set('subject', subject);
      next.set('topic', activeTopic);
      next.set('type', type);
      next.set('count', String(count));
    } else {
      next.delete('unseen');
    }
    setSearchParams(next, { replace: true });
  };

  return (
    <Layout
      hideNav={isDemo}
      minimalFooter={isDemo}
      footerLinks={[
        { label: 'Home', to: '/' },
        { label: 'Upload', to: '/upload' },
        { label: 'Progress', to: '/progress' },
      ]}
    >
      <div className="page-head illustrated-head">
        <span className="kicker">Quiz</span>
        <h1 className="page-title">Set up a quiz</h1>
        <p className="page-subtitle">Filter by subject, topic, question format, and session length.</p>
        {!loading && !error && allQuestions.length > 0 && (
          <Illustration
            name="choose"
            staticOnly
            hideOnMobile
            maxWidthDesktop={180}
            className="illustration-heading"
          />
        )}
      </div>

      {loading ? (
        <LoadingState label="Loading quiz setup…" rows={4} />
      ) : error ? (
        <ErrorState title="Failed to load quiz setup" copy={error} onRetry={handleRetry} />
      ) : allQuestions.length === 0 ? (
        <EmptyState
          illustration="missing-piece"
          title="Question bank is empty"
          copy="Upload study notes first to generate MCQ and MSQ questions before starting a quiz."
          to={isDemo ? base : "/upload"}
          ctaLabel={isDemo ? "Back to setup" : "Upload notes"}
          secondaryTo="/"
          secondaryLabel="Back to Home"
        />
      ) : (
        <>
          {unfinishedQuiz && (
            <section className="home-resume-banner" aria-label="Unfinished quiz">
              <div className="home-resume-info">
                <div className="home-resume-title">Unfinished quiz</div>
                <div className="home-resume-sub">
                  {unfinishedQuiz.label} · {savedParts.join(' · ')}
                </div>
              </div>
              <div className="home-resume-actions">
                <Link className="btn btn-primary btn-sm" to={`${base}/session`}>
                  Resume quiz (question {unfinishedQuiz.currentQuestionNumber} of {unfinishedQuiz.total})
                </Link>
                {tourChoiceExists && (
                  <Link className="btn btn-secondary btn-sm" to={`${base}/session?tour=1`}>
                    Replay tour
                  </Link>
                )}
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  disabled={isEndingQuiz}
                  onClick={handleEndUnfinished}
                >
                  {isEndingQuiz ? 'Ending…' : 'End quiz'}
                </button>
              </div>
            </section>
          )}

          <div className="split-grid reveal">
            <section className="stack-lg quiz-setup-options" aria-label="Quiz options">
              {weakHint && <div className="inline-notice is-info">{weakHint}</div>}

              <label className="quiz-unseen-toggle">
                <input
                  type="checkbox"
                  checked={unseenOnly}
                  onChange={(event) => handleUnseenChange(event.target.checked)}
                />
                <span>Only include never-attempted questions</span>
                <span className="meta-mono">
                  {matchingQuestions.length} {unseenOnly ? 'unseen' : 'matching'}
                </span>
              </label>

              <div className="field-group">
                <span className="field-label" id="setup-subj-label">
                  1. Subject
                </span>
                <SegmentedControl
                  labelledBy="setup-subj-label"
                  options={subjects.map((s) => ({
                    value: s.code,
                    label: s.shortName,
                    count: s.questionCount,
                  }))}
                  value={subject}
                  onChange={(val) => {
                    setSubject(val);
                    setTopic('ALL');
                    setWeakHint('');
                  }}
                />
              </div>

              <div className="field-group">
                <span className="field-label" id="setup-topic-label">
                  2. Topic
                </span>
                {topics.length > 0 ? (
                  <SegmentedControl
                    labelledBy="setup-topic-label"
                    options={[
                      { value: 'ALL', label: 'All topics' },
                      ...topics.map((t) => ({ value: t.topic, label: t.topic, count: t.count })),
                    ]}
                    value={activeTopic}
                    onChange={(val) => {
                      setTopic(val);
                      setWeakHint('');
                    }}
                  />
                ) : (
                  <div className="inline-notice">
                    No topics in {subject} yet. Upload notes to add questions.
                  </div>
                )}
              </div>

              <div className="field-group">
                <span className="field-label" id="setup-type-label">
                  3. Question type
                </span>
                <SegmentedControl<QuestionFilterType>
                  labelledBy="setup-type-label"
                  options={[
                    { value: 'MIXED', label: 'Mixed' },
                    { value: 'MCQ', label: 'MCQ only' },
                    { value: 'MSQ', label: 'MSQ only' },
                  ]}
                  value={type}
                  onChange={setType}
                />
              </div>

              <div className="field-group">
                <span className="field-label" id="setup-count-label">
                  <span>4. Number of questions</span>
                  <span className="tabular">{poolCount} matching</span>
                </span>
                <SegmentedControl
                  labelledBy="setup-count-label"
                  options={uniqueCountOptions}
                  value={String(effectiveCount)}
                  onChange={(val) => setCount(Number(val))}
                />
              </div>

              <div className="field-group">
                <span className="field-label" id="setup-time-label">5. Seconds per question</span>
                <SegmentedControl
                  labelledBy="setup-time-label"
                  options={[
                    { value: '90', label: '90 seconds' },
                    { value: '120', label: '120 seconds' },
                    { value: '180', label: '180 seconds' },
                  ]}
                  value={String(secondsPerQuestion)}
                  onChange={(value) => setSecondsPerQuestion(Number(value) as 90 | 120 | 180)}
                />
              </div>

              {poolCount === 0 && (
                <div className="inline-notice is-error stack-sm">
                  <p>
                    <strong>{unseenOnly ? 'No unseen questions match these filters.' : 'No matching questions.'}</strong>{' '}
                    {unseenOnly
                      ? 'Change the subject, topic or type, or turn off the unseen-only option.'
                      : `${subject} currently has 0 questions for this filter.`}
                  </p>
                  <div className="btn-row">
                    {!isDemo && <Link
                      className="btn btn-secondary btn-sm"
                      to={`/upload?subject=${encodeURIComponent(subject)}`}
                    >
                      Upload {subject} notes
                    </Link>}
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => {
                        setSubject('DBMS');
                        setTopic('ALL');
                        setType('MIXED');
                        setCount(10);
                        setWeakHint('');
                      }}
                    >
                      Reset filters
                    </button>
                  </div>
                </div>
              )}
            </section>

            <aside className="flat-section stack-lg quiz-setup-summary" aria-label="Session summary">
              <div className="panel-heading-bar is-flush">
                <h2 className="section-title">Session summary</h2>
                <span className="meta-mono is-sm">Exact match</span>
              </div>
              <div>
                <span className="stat-label">Questions queued</span>
                <div className="pool-count-big">{effectiveCount}</div>
                <p className="copy-muted is-top">Out of {poolCount} matching questions in bank</p>
              </div>
              <ul className="summary-list">
                <li className="summary-row">
                  <span className="summary-key">Subject</span>
                  <span className="summary-val">{subject}</span>
                </li>
                <li className="summary-row">
                  <span className="summary-key">Topic</span>
                  <span className="summary-val">{activeTopic === 'ALL' ? 'All topics' : activeTopic}</span>
                </li>
                <li className="summary-row">
                  <span className="summary-key">Format</span>
                  <span className="summary-val">{type === 'MIXED' ? 'MCQ + MSQ' : type}</span>
                </li>
                <li className="summary-row">
                  <span className="summary-key">Marking</span>
                  <span className="summary-val">MCQ −1/3 · MSQ exact match</span>
                </li>
                <li className="summary-row">
                  <span className="summary-key">Timer</span>
                  <span className="summary-val">{secondsPerQuestion} seconds per question</span>
                </li>
              </ul>
              <div className="stack-sm">
                <button
                  type="button"
                  className="btn btn-primary btn-block"
                  disabled={effectiveCount === 0 || starting}
                  onClick={() => handleStart()}
                >
                  {starting ? 'Starting…' : `Start quiz (${effectiveCount})`}
                </button>
                {tourChoiceExists && !unfinishedQuiz && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-block"
                    disabled={effectiveCount === 0 || starting}
                    onClick={() => handleStart(true)}
                  >
                    Start quiz with tour
                  </button>
                )}
                {startError && (
                  <p className="inline-notice is-error" role="alert">
                    {startError}
                  </p>
                )}
              </div>
            </aside>
          </div>
        </>
      )}
    </Layout>
  );
}
