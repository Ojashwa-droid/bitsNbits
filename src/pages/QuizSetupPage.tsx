import { normalizeSubjectName, TAXONOMY_BY_CODE } from '../data/taxonomy';
import { useQuizMode } from '../hooks/useQuizMode';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getUrlStateOverride } from '../api/client';
import { Layout } from '../components/Layout';
import { SelectionArrow } from '../components/SelectionArrow';
import { SelectionDisclosure } from '../components/SelectionDisclosure';
import { OptionPicker } from '../components/OptionPicker';
import { PageTransitionLink as Link, usePageNavigate } from '../components/PageTransition';
import { SegmentedControl } from '../components/SegmentedControl';
import { ErrorState, LoadingState } from '../components/StateViews';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import type { Question, QuestionFilterType, QuizTimeLimit, SubjectStats, UnfinishedQuizSummary } from '../types';
import { marksForQuestion } from '../utils/quizScore';

export function QuizSetupPage() {
  const { api: { getSubjects, getQuestions, getUnfinishedQuiz, getUnseenQuestionIds, startQuiz, finishQuiz }, base, isDemo } = useQuizMode();
  useDocumentTitle('Quiz | bitsNbits');
  const navigate = usePageNavigate();
  const setupFormRef = useRef<HTMLFormElement>(null);
  const [searchParams, setSearchParams] = useSearchParams();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [subjects, setSubjects] = useState<SubjectStats[]>([]);
  const [allQuestions, setAllQuestions] = useState<Question[]>([]);
  const [unseenQuestionIds, setUnseenQuestionIds] = useState<string[]>([]);
  const [unfinishedQuiz, setUnfinishedQuiz] = useState<UnfinishedQuizSummary | null>(null);
  const [isEndingQuiz, setIsEndingQuiz] = useState(false);

  const initialType = (searchParams.get('type') || 'MIXED').toUpperCase();
  const [subject, setSubject] = useState(normalizeSubjectName(searchParams.get('subject') || 'Databases'));
  const [topic, setTopic] = useState(searchParams.get('topic') || 'ALL');
  const [subtopic, setSubtopic] = useState(searchParams.get('subtopic') || 'ALL');
  const [type, setType] = useState<QuestionFilterType>(
    initialType === 'MCQ' || initialType === 'MSQ' ? initialType : 'MIXED',
  );
  const [count, setCount] = useState(Number(searchParams.get('count')) || 5);
  const [secondsPerQuestion, setSecondsPerQuestion] = useState<QuizTimeLimit>(() => {
    const value = Number(searchParams.get('seconds'));
    return value === 60 || value === 120 || value === 180 ? value : 90;
  });
  const [weakHint, setWeakHint] = useState('');

  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState('');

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
        let nextSubject = normalizeSubjectName(searchParams.get('subject') || 'Databases');
        let nextTopic = paramTopic || 'ALL';
        let nextHint = '';

        if (weakMode && !paramTopic && subjectData.weakestTopic) {
          nextSubject = subjectData.weakestTopic.subject;
          nextTopic = subjectData.weakestTopic.topic;
          nextHint = `Pre-selected weakest topic: ${nextSubject} · ${nextTopic} (${subjectData.weakestTopic.accuracy}% accuracy).`;
        } else if (weakMode && !subjectData.weakestTopic) {
          nextHint = 'No weak topics recorded yet. Start with a mixed Databases quiz to map your baseline.';
        }

        const validSubject = subjectData.subjects.some((s) => s.code === nextSubject);
        if ((!validSubject || (!searchParams.has('subject') && !questions.some((q) => q.subject === nextSubject))) && subjectData.subjects.length > 0) {
          nextSubject = subjectData.subjects.find((s) => s.questionCount > 0)?.code ?? subjectData.subjects[0].code;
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
    const taxonomyTopics = TAXONOMY_BY_CODE.get(subject)?.topics.map((entry) => entry.topic) ?? [];
    const names = [...new Set([...taxonomyTopics, ...map.keys()])];
    return names.map((name) => ({ topic: name, count: map.get(name) ?? 0 }));
  }, [allQuestions, subject]);

  const activeTopic = topic !== 'ALL' && !topics.some((t) => t.topic === topic) ? 'ALL' : topic;
  const subtopics = useMemo(() => {
    const taxonomy = TAXONOMY_BY_CODE.get(subject)?.topics.find((entry) => entry.topic === activeTopic);
    const names = allQuestions.filter((q) => q.subject === subject && q.topic === activeTopic && q.subtopic)
      .map((q) => q.subtopic!);
    return [...new Set([...(taxonomy?.subtopics ?? []), ...names])];
  }, [allQuestions, subject, activeTopic]);
  const activeSubtopic = activeTopic !== 'ALL' && subtopics.includes(subtopic) ? subtopic : 'ALL';

  const matchingQuestions = useMemo(
    () => {
      const unseenOrder = new Map(unseenQuestionIds.map((id, index) => [id, index]));
      return allQuestions.filter((q) => {
        if (subject !== 'ALL' && q.subject !== subject) return false;
        if (activeTopic !== 'ALL' && q.topic !== activeTopic) return false;
        if (activeSubtopic !== 'ALL' && q.subtopic !== activeSubtopic) return false;
        if (type !== 'MIXED' && q.type !== type) return false;
        if (unseenOnly && !unseenOrder.has(q.id)) return false;
        return true;
      }).sort((a, b) => (unseenOrder.get(a.id) ?? 0) - (unseenOrder.get(b.id) ?? 0));
    },
    [allQuestions, subject, activeTopic, activeSubtopic, type, unseenOnly, unseenQuestionIds],
  );

  const poolCount = matchingQuestions.length;
  const effectiveCount =
    poolCount === 0 ? 0 : count > poolCount ? poolCount : count < 1 ? Math.min(5, poolCount) : count;

  const preparedQuestions = useMemo(() => {
    const candidates = [...matchingQuestions];
    if (!unseenOnly) {
      for (let i = candidates.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
      }
    }
    return candidates.slice(0, effectiveCount);
  }, [matchingQuestions, effectiveCount, unseenOnly]);
  const maximumMarks = preparedQuestions.reduce((sum, question) => sum + marksForQuestion(question), 0);
  const targetSeconds = preparedQuestions.length * secondsPerQuestion;
  const targetDuration = `${Math.floor(targetSeconds / 60)} min${targetSeconds % 60 ? ` ${targetSeconds % 60} s` : ''}`;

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

  const handleStart = async () => {
    if (!preparedQuestions.length || starting) return;
    setStartError('');
    setStarting(true);
    try {
      await startQuiz({
        questionIds: preparedQuestions.map((question) => question.id),
        subject,
        topic: activeTopic,
        subtopic: activeSubtopic,
        type,
        count: effectiveCount,
        secondsPerQuestion,
        label: `${subject} · ${activeTopic === 'ALL' ? 'All topics' : activeTopic}${activeSubtopic === 'ALL' ? '' : ' · ' + activeSubtopic}`,
      });
      const params = new URLSearchParams();
      params.set('transition', 'quiz-start-motion');
      const query = params.toString();
      navigate(`${base}/session${query ? `?${query}` : ''}`);
    } catch (err) {
      setStartError(err instanceof Error ? err.message : 'Unable to start quiz.');
      setStarting(false);
    }
  };

  const countChoices = [
    ...Array.from({ length: Math.min(poolCount, 20) }, (_, index) => index + 1),
    ...[25, 30, 40, 50, 75, 100].filter((value) => value <= poolCount),
    ...(count > 0 && count <= poolCount ? [count] : []),
  ].sort((a, b) => a - b);
  const countOptions = [
    ...countChoices.filter((num) => num <= poolCount).map((num) => ({
      value: String(num),
      label: String(num),
      disabled: false,
    })),
    {
      value: String(poolCount),
      label: `All (${poolCount})`,
      disabled: poolCount === 0,
    },
  ];

  // Keep the All option unique when its count matches a preset.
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
      next.set('subtopic', activeSubtopic);
      next.set('type', type);
      next.set('count', String(count));
    } else {
      next.delete('unseen');
    }
    setSearchParams(next, { replace: true });
  };

  const availableQuestions = useMemo(() => unseenOnly
    ? allQuestions.filter((question) => unseenQuestionIds.includes(question.id))
    : allQuestions, [allQuestions, unseenOnly, unseenQuestionIds]);
  const subjectQuestions = useMemo(() => availableQuestions.filter((question) => question.subject === subject), [availableQuestions, subject]);
  const topicQuestions = useMemo(() => subjectQuestions.filter((question) => activeTopic === 'ALL' || question.topic === activeTopic), [subjectQuestions, activeTopic]);
  const selectedQuestions = useMemo(() => topicQuestions.filter((question) => activeSubtopic === 'ALL' || question.subtopic === activeSubtopic), [topicQuestions, activeSubtopic]);
  useEffect(() => {
    if (type !== 'MIXED' && selectedQuestions.length && !selectedQuestions.some((question) => question.type === type)) {
      setType('MIXED');
    }
  }, [type, selectedQuestions]);
  const topicCounts = new Map<string, number>();
  for (const question of subjectQuestions) {
    topicCounts.set(question.topic, (topicCounts.get(question.topic) ?? 0) + 1);
  }
  const subjectCounts = new Map<string, number>();
  for (const question of availableQuestions) {
    subjectCounts.set(question.subject, (subjectCounts.get(question.subject) ?? 0) + 1);
  }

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
      <header className="page-head quiz-setup-head">
        <h1 className="page-title">Set up a quiz</h1>
      </header>

      {loading ? (
        <LoadingState label="Loading quiz setup…" rows={4} />
      ) : error ? (
        <ErrorState title="Failed to load quiz setup" copy={error} onRetry={handleRetry} />
      ) : allQuestions.length === 0 ? (
        <section className="quiz-setup-empty">
          <h2>Question bank is empty</h2>
          <p>No questions are available yet.</p>
          {!isDemo && <Link className="btn btn-primary" to="/upload">Upload notes</Link>}
        </section>
      ) : (
        <>
          {unfinishedQuiz && (
            <section className="home-resume-banner quiz-setup-resume" aria-label="Unfinished quiz">
              <div className="home-resume-info">
                <div className="home-resume-title">Unfinished quiz</div>
                <div className="home-resume-sub">{unfinishedQuiz.label} · Question {unfinishedQuiz.currentQuestionNumber} of {unfinishedQuiz.total} · {savedParts.join(' · ')}</div>
              </div>
              <div className="home-resume-actions">
                <Link className="btn btn-primary btn-sm" to={base + '/session'}>
                  Resume quiz
                </Link>
                <button type="button" className="btn btn-danger btn-sm" disabled={isEndingQuiz} onClick={handleEndUnfinished}>
                  {isEndingQuiz ? 'Ending…' : 'End quiz'}
                </button>
              </div>
            </section>
          )}

          <form ref={setupFormRef} className="quiz-setup-form reveal" onSubmit={(event) => { event.preventDefault(); void handleStart(); }}>
            {weakHint && <p className="inline-notice is-info">{weakHint}</p>}
            {unseenOnly && (
              <label className="quiz-unseen-toggle">
                <input type="checkbox" checked onChange={(event) => handleUnseenChange(event.target.checked)} />
                <span>Only include never-attempted questions</span>
              </label>
            )}

            <section className="upload-choice-section" aria-labelledby="setup-subject-heading">
              <div className="upload-choice-heading"><h2 id="setup-subject-heading">Subject</h2></div>
              <SegmentedControl
                className="upload-subject-options quiz-subject-options"
                labelledBy="setup-subject-heading"
                options={subjects.map((item) => {
                  const amount = subjectCounts.get(item.code) ?? 0;
                  return { value: item.code, label: amount ? item.name : item.name + ' · Coming soon', disabled: amount === 0 };
                })}
                value={subject}
                onChange={(value) => { setSubject(value); setTopic('ALL'); setSubtopic('ALL'); setWeakHint(''); }}
              />
            </section>

            <section className="upload-choice-section" aria-labelledby="setup-topic-heading">
              <div className="upload-choice-heading"><h2 id="setup-topic-heading">Topic</h2></div>
              <SegmentedControl
                className="upload-topic-options quiz-topic-options"
                labelledBy="setup-topic-heading"
                options={[
                  { value: 'ALL', label: 'All topics', disabled: subjectQuestions.length === 0 },
                  ...topics.map((item) => {
                    const amount = topicCounts.get(item.topic) ?? 0;
                    return { value: item.topic, label: amount ? item.topic : item.topic + ' · Coming soon', disabled: amount === 0 };
                  }),
                ]}
                value={activeTopic}
                onChange={(value) => { setTopic(value); setSubtopic('ALL'); setWeakHint(''); }}
              />
            </section>

            <SelectionDisclosure open={activeTopic !== 'ALL'}>
              <section className="upload-choice-section" aria-labelledby="setup-subtopic-heading">
                <div className="upload-choice-heading"><h2 id="setup-subtopic-heading">Subtopic</h2></div>
                <SegmentedControl className="upload-topic-options quiz-subtopic-options" labelledBy="setup-subtopic-heading"
                  options={[
                    { value: 'ALL', label: 'All subtopics' },
                    ...subtopics.map((name) => {
                      const amount = topicQuestions.filter((question) => question.subtopic === name).length;
                      return { value: name, label: amount ? name : name + ' · Coming soon', disabled: !amount };
                    }),
                  ]}
                  value={activeSubtopic} onChange={(value) => { setSubtopic(value); setWeakHint(''); }} />
              </section>
            </SelectionDisclosure>

            <section className="quiz-settings-row" aria-label="Quiz settings">
              <div className="quiz-setting">
                <h2>Question type</h2>
                <OptionPicker label="Question type" align="left" value={type}
                  onChange={(value) => setType(value as QuestionFilterType)}
                  options={[
                    { value: 'MIXED', label: 'Mixed · ' + selectedQuestions.length, disabled: !selectedQuestions.length },
                    ...(['MCQ', 'MSQ'] as const).map((kind) => {
                      const amount = selectedQuestions.filter((question) => question.type === kind).length;
                      return { value: kind, label: kind + ' · ' + amount + (amount ? '' : ' · Coming soon'), disabled: !amount };
                    }),
                  ]} />
              </div>
              <div className="quiz-setting">
                <h2>Number of questions</h2>
                <OptionPicker label="Number of questions" align="left" value={String(effectiveCount)}
                  options={uniqueCountOptions} onChange={(value) => setCount(Number(value))} />
              </div>
              <div className="quiz-setting">
                <h2>Time per question</h2>
                <OptionPicker label="Time per question" align="left" value={String(secondsPerQuestion)}
                  options={[60, 90, 120, 180].map((seconds) => ({ value: String(seconds), label: seconds + ' seconds' }))}
                  onChange={(value) => setSecondsPerQuestion(Number(value) as QuizTimeLimit)} />
              </div>
            </section>

            <section className="quiz-summary-panel" aria-labelledby="quiz-summary-heading" aria-live="polite">
              <h2 id="quiz-summary-heading">Quiz summary</h2>
              <dl className="quiz-summary-syllabus">
                <div><dt>Subject</dt><dd>{subject}</dd></div>
                <div><dt>Topic</dt><dd>{activeTopic === 'ALL' ? 'All topics' : activeTopic}</dd></div>
                <div><dt>Subtopic</dt><dd>{activeSubtopic === 'ALL' ? 'All subtopics' : activeSubtopic}</dd></div>
              </dl>
              <dl className="quiz-summary-stats">
                <div><dt>Questions</dt><dd>{preparedQuestions.length}</dd></div>
                <div><dt>Maximum marks</dt><dd>{maximumMarks}</dd></div>
                <div><dt>Question type</dt><dd>{type === 'MIXED' ? 'Mixed' : type}</dd></div>
                <div><dt>Target duration</dt><dd>{targetDuration}</dd></div>
                <div><dt>Time per question</dt><dd>{secondsPerQuestion} s</dd></div>
              </dl>
            </section>

            <div className="quiz-setup-start">
              {poolCount === 0 && (
                <p className="inline-notice" role="status">
                  {unseenOnly ? 'No unseen questions match these filters.' : 'No questions match this selection. Choose another type or topic.'}
                </p>
              )}
              <div className="quiz-setup-start-actions">
                <button type="submit" className="btn btn-primary" disabled={!preparedQuestions.length || starting}>
                  {starting ? 'Starting…' : 'Start quiz'}
                </button>
              </div>
              {startError && <p className="inline-notice is-error" role="alert">{startError}</p>}
            </div>

            <SelectionArrow formRef={setupFormRef}
              fromSelector=".quiz-subject-options .seg-btn[aria-checked='true']"
              toSelector=".quiz-topic-options .seg-btn[aria-checked='true']"
              active={activeTopic !== 'ALL'} revision={subject + ':' + activeTopic} />
            <SelectionArrow formRef={setupFormRef}
              fromSelector=".quiz-topic-options .seg-btn[aria-checked='true']"
              toSelector=".quiz-subtopic-options .seg-btn[aria-checked='true']"
              active={activeTopic !== 'ALL' && activeSubtopic !== 'ALL'} revision={subject + ':' + activeTopic + ':' + activeSubtopic} />
          </form>
        </>
      )}
    </Layout>
  );
}
