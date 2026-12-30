import type {
  AccuracyDayPoint,
  ActiveQuizPayload,
  ActivityCell,
  ActivityMonth,
  Attempt,
  DashboardData,
  DailyOutcomePoint,
  EmptySubjectInfo,
  GradedResult,
  MistakeEntry,
  Question,
  QuestionFilterType,
  QuestionReport,
  QuizResult,
  QuizResultItem,
  QuizSession,
  ProgressResponse,
  RecallGroup,
  RecallItem,
  SubjectBarItem,
  SubjectsResponse,
  TopicProgressRow,
  TodaySquare,
  UnfinishedQuizSummary,
  UploadBatch,
  UploadStage,
  WeakestTopicSummary,
} from '../types';
import {
  clone,
  delay,
  getUrlStateOverride,
  maybeInjectErrorOrDelay,
  readStorage,
  removeStorage,
  STORAGE_KEYS,
  writeStorage,
} from './client';
import {
  DAILY_GOAL,
  NOTE_TYPES,
  SEED_ATTEMPT_PLAN,
  SEED_QUESTIONS,
  SUBJECT_CATALOG,
  UPLOAD_POOLS,
} from './mockData';

export { NOTE_TYPES, SUBJECT_CATALOG, DAILY_GOAL };

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function startOfLocalDay(dateObj: Date): Date {
  return new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
}

function addDays(dateObj: Date, days: number): Date {
  return new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate() + days);
}

function toLocalDateKey(dateOrTs: Date | number): string {
  const d = dateOrTs instanceof Date ? dateOrTs : new Date(dateOrTs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatDateLabel(dateObj: Date): string {
  return `${MONTH_NAMES[dateObj.getMonth()]} ${dateObj.getDate()}, ${dateObj.getFullYear()}`;
}

function formatShortDateLabel(dateObj: Date): string {
  return `${MONTH_NAMES[dateObj.getMonth()]} ${dateObj.getDate()}`;
}

function pickWrongSelection(q: Question): number[] {
  for (let i = 0; i < q.options.length; i++) {
    if (!q.correct.includes(i)) {
      return [i];
    }
  }
  return [0];
}

function normalizeIndexes(arr: number[]): number[] {
  const seen = new Set<number>();
  const out: number[] = [];
  for (const raw of arr) {
    const n = Number(raw);
    if (!Number.isNaN(n) && !seen.has(n)) {
      seen.add(n);
      out.push(n);
    }
  }
  out.sort((a, b) => a - b);
  return out;
}

export function sameIndexSet(a: number[], b: number[]): boolean {
  const sa = normalizeIndexes(a);
  const sb = normalizeIndexes(b);
  if (sa.length !== sb.length) return false;
  return sa.every((val, idx) => val === sb[idx]);
}

function shuffle<T>(list: T[]): T[] {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function ensureSeeded(): Question[] {
  const existing = readStorage<Question[] | null>(STORAGE_KEYS.questions, null);
  if (!Array.isArray(existing) || existing.length === 0) {
    const seeded = SEED_QUESTIONS.map((question) => ({ ...question, marks: question.marks ?? 1 }));
    writeStorage(STORAGE_KEYS.questions, seeded);
    return clone(seeded);
  }
  const normalized = existing.map((question) => ({
    ...question,
    marks: typeof question.marks === 'number' && Number.isFinite(question.marks) && question.marks > 0
      ? question.marks
      : 1,
  }));
  if (normalized.some((question, index) => question.marks !== existing[index]?.marks)) {
    writeStorage(STORAGE_KEYS.questions, normalized);
  }
  return normalized;
}

function ensureAttemptsSeeded(questions: Question[]): Attempt[] {
  let flag: string | null = null;
  try {
    flag = window.localStorage.getItem(STORAGE_KEYS.historySeeded);
  } catch {
    flag = null;
  }
  const existing = readStorage<Attempt[] | null>(STORAGE_KEYS.attempts, null);
  if (flag === 'cleared' || flag === 'seeded_v2') {
    return Array.isArray(existing) ? existing : [];
  }
  if (Array.isArray(existing) && existing.length > 0 && flag !== 'seeded') {
    return existing;
  }
  if (flag === 'seeded' && Array.isArray(existing) && existing.length > 90) {
    return existing;
  }

  const today = startOfLocalDay(new Date());
  const seeded: Attempt[] = [];
  for (const [daysAgo, qIdxs, outcomes] of SEED_ATTEMPT_PLAN) {
    const baseDay = addDays(today, -daysAgo);
    for (let k = 0; k < qIdxs.length; k++) {
      const q = questions[qIdxs[k]];
      if (!q) continue;
      const ok = outcomes[k] === 1;
      const minutes = 9 * 60 + k * 20;
      const ts = new Date(
        baseDay.getFullYear(),
        baseDay.getMonth(),
        baseDay.getDate(),
        Math.floor(minutes / 60),
        minutes % 60,
        0,
      ).getTime();
      seeded.push({
        questionId: q.id,
        subject: q.subject,
        topic: q.topic,
        type: q.type,
        selected: ok ? q.correct.slice() : pickWrongSelection(q),
        correct: ok,
        skipped: false,
        timestamp: ts,
      });
    }
  }

  writeStorage(STORAGE_KEYS.attempts, seeded);
  try {
    window.localStorage.setItem(STORAGE_KEYS.historySeeded, 'seeded_v2');
  } catch {
    /* ignore storage errors */
  }
  return seeded;
}

function computeAccuracyStats(attempts: Attempt[]) {
  let answered = 0;
  let correct = 0;
  let skipped = 0;
  for (const a of attempts) {
    if (a.skipped) {
      skipped++;
    } else {
      answered++;
      if (a.correct) correct++;
    }
  }
  return {
    total: attempts.length,
    answered,
    correct,
    skipped,
    accuracy: answered > 0 ? Math.round((correct / answered) * 100) : null,
  };
}

function getWeakestTopicInternal(attempts: Attempt[]): WeakestTopicSummary | null {
  const topicMap = new Map<string, { subject: string; topic: string; answered: number; correct: number }>();
  for (const a of attempts) {
    if (a.skipped) continue;
    const key = `${a.subject}::${a.topic}`;
    const entry = topicMap.get(key) ?? { subject: a.subject, topic: a.topic, answered: 0, correct: 0 };
    entry.answered++;
    if (a.correct) entry.correct++;
    topicMap.set(key, entry);
  }
  const ranked: WeakestTopicSummary[] = Array.from(topicMap.values()).map((entry) => ({
    ...entry,
    accuracy: Math.round((entry.correct / entry.answered) * 100),
  }));
  if (ranked.length === 0) return null;
  ranked.sort((a, b) => (a.accuracy !== b.accuracy ? a.accuracy - b.accuracy : b.answered - a.answered));
  return ranked[0];
}

function getFirstUnansweredIndex(session: QuizSession): number {
  if (!session.questionIds.length) return 0;
  for (let i = 0; i < session.questionIds.length; i++) {
    const ans = session.answers[session.questionIds[i]];
    if (!ans || !ans.submitted) {
      return i;
    }
  }
  return Math.max(0, Math.min(Number(session.currentIndex) || 0, session.questionIds.length - 1));
}

function buildUnfinishedQuizSummary(session: QuizSession | null): UnfinishedQuizSummary | null {
  if (!session || !Array.isArray(session.questionIds) || session.questionIds.length === 0) {
    return null;
  }
  const total = session.questionIds.length;
  const resumeIdx = getFirstUnansweredIndex(session);
  let answeredCount = 0;
  let skippedCount = 0;
  for (const qId of session.questionIds) {
    const ans = session.answers[qId];
    if (ans && ans.submitted) {
      if (ans.skipped) skippedCount++;
      else answeredCount++;
    }
  }
  return {
    id: session.id,
    currentIndex: resumeIdx,
    currentQuestionNumber: resumeIdx + 1,
    total,
    answeredCount,
    skippedCount,
    untriedCount: total - answeredCount - skippedCount,
    label: session.config?.label || 'Practice session',
    startedAt: session.startedAt,
    lastSavedAt: session.lastSavedAt || session.startedAt,
  };
}

function getPersonalAttempts(attempts: Attempt[]): { attempts: Attempt[]; sampleHistoryExcluded: boolean } {
  let seedMarker: string | null = null;
  try {
    seedMarker = window.localStorage.getItem(STORAGE_KEYS.historySeeded);
  } catch {
    seedMarker = null;
  }

  if (seedMarker !== 'seeded_v2') {
    return { attempts, sampleHistoryExcluded: false };
  }

  const seededCount = SEED_ATTEMPT_PLAN.reduce((count, [, indexes]) => count + indexes.length, 0);
  return {
    attempts: attempts.slice(Math.min(seededCount, attempts.length)),
    sampleHistoryExcluded: true,
  };
}

function buildPersonalDashboardData(questions: Question[], allAttempts: Attempt[]): DashboardData['personal'] {
  const split = getPersonalAttempts(allAttempts);
  const graded = split.attempts.filter((attempt) => !attempt.skipped);
  const byDay = new Map<string, { count: number; correct: number; wrong: number }>();
  for (const attempt of graded) {
    const key = toLocalDateKey(attempt.timestamp);
    const bucket = byDay.get(key) ?? { count: 0, correct: 0, wrong: 0 };
    bucket.count++;
    if (attempt.correct) bucket.correct++;
    else bucket.wrong++;
    byDay.set(key, bucket);
  }

  const today = startOfLocalDay(new Date());
  const todayKey = toLocalDateKey(today);
  const todayAttempts = graded
    .filter((attempt) => toLocalDateKey(attempt.timestamp) === todayKey)
    .sort((a, b) => a.timestamp - b.timestamp);
  const todayVisible = todayAttempts.slice(0, DAILY_GOAL);
  const todayCorrect = todayAttempts.filter((attempt) => attempt.correct).length;
  const todayWrong = todayAttempts.length - todayCorrect;
  const todaySquares: TodaySquare[] = Array.from({ length: DAILY_GOAL }, (_, index) => {
    const attempt = todayVisible[index];
    return attempt
      ? {
          index: index + 1,
          status: attempt.correct ? 'correct' : 'wrong',
          subject: attempt.subject,
          topic: attempt.topic,
        }
      : { index: index + 1, status: 'remaining', subject: null, topic: null };
  });

  let currentStreak = 0;
  const cursorOffset = byDay.has(todayKey) ? 0 : 1;
  for (let offset = cursorOffset; offset < 365; offset++) {
    const bucket = byDay.get(toLocalDateKey(addDays(today, -offset)));
    if (!bucket || bucket.count === 0) break;
    currentStreak++;
  }

  const firstByQuestion = new Map<string, Attempt>();
  for (const attempt of graded) {
    const previous = firstByQuestion.get(attempt.questionId);
    if (!previous || attempt.timestamp < previous.timestamp) firstByQuestion.set(attempt.questionId, attempt);
  }
  const firstAttempts = Array.from(firstByQuestion.values());
  const firstByDay = new Map<string, { correct: number; wrong: number }>();
  for (const attempt of firstAttempts) {
    const key = toLocalDateKey(attempt.timestamp);
    const bucket = firstByDay.get(key) ?? { correct: 0, wrong: 0 };
    if (attempt.correct) bucket.correct++;
    else bucket.wrong++;
    firstByDay.set(key, bucket);
  }

  let weekAnswered = 0;
  let weekCorrect = 0;
  for (let offset = 0; offset < 7; offset++) {
    const bucket = firstByDay.get(toLocalDateKey(addDays(today, -offset)));
    if (bucket) {
      weekAnswered += bucket.correct + bucket.wrong;
      weekCorrect += bucket.correct;
    }
  }

  const monthStart = new Date(today.getFullYear(), today.getMonth() - 11, 1);
  const gridStart = addDays(monthStart, -monthStart.getDay());
  const activityGrid: ActivityCell[] = [];
  const activityMonths: ActivityMonth[] = [];
  for (let offset = 0; offset < 12; offset++) {
    const monthDate = new Date(monthStart.getFullYear(), monthStart.getMonth() + offset, 1);
    const nextMonthDate = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 1);
    const daysInMonth = Math.round((Date.UTC(nextMonthDate.getFullYear(), nextMonthDate.getMonth(), 1) - Date.UTC(monthDate.getFullYear(), monthDate.getMonth(), 1)) / 86_400_000);
    const firstGridColumn = Math.floor((Date.UTC(monthDate.getFullYear(), monthDate.getMonth(), 1) - Date.UTC(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate())) / 86_400_000 / 7);
    const lastDate = monthDate.getFullYear() === today.getFullYear() && monthDate.getMonth() === today.getMonth()
      ? today.getDate()
      : daysInMonth;
    const weekCount = Math.ceil((monthDate.getDay() + daysInMonth) / 7);
    activityMonths.push({
      colIndex: firstGridColumn,
      label: MONTH_NAMES[monthDate.getMonth()],
      dateKey: toLocalDateKey(monthDate),
      weekCount,
      inLast3Months: offset >= 9,
    });
    for (let dayOfMonth = 1; dayOfMonth <= lastDate; dayOfMonth++) {
      const day = new Date(monthDate.getFullYear(), monthDate.getMonth(), dayOfMonth);
      const dateKey = toLocalDateKey(day);
      const bucket = byDay.get(dateKey);
      const count = bucket?.count ?? 0;
      const level: ActivityCell['level'] = count >= 7 ? 4 : count >= 5 ? 3 : count >= 3 ? 2 : count > 0 ? 1 : 0;
      activityGrid.push({
        dateKey,
        label: formatDateLabel(day),
        col: Math.floor((monthDate.getDay() + dayOfMonth - 1) / 7),
        row: day.getDay(),
        count,
        correct: bucket?.correct ?? 0,
        accuracy: count > 0 ? Math.round(((bucket?.correct ?? 0) / count) * 100) : null,
        level,
        isFuture: false,
        inLast3Months: offset >= 9,
      });
    }
  }

  const dailyOutcomes30Days: DailyOutcomePoint[] = [];
  const dailyOutcomesBySubject: Record<string, DailyOutcomePoint[]> = {};
  for (let offset = 29; offset >= 0; offset--) {
    const day = addDays(today, -offset);
    const bucket = firstByDay.get(toLocalDateKey(day));
    dailyOutcomes30Days.push({
      dateKey: toLocalDateKey(day),
      label: formatDateLabel(day),
      shortLabel: formatShortDateLabel(day),
      correct: bucket?.correct ?? 0,
      wrong: bucket?.wrong ?? 0,
    });
  }

  for (const subject of SUBJECT_CATALOG) {
    const subjectByDay = new Map<string, { correct: number; wrong: number }>();
    for (const attempt of firstAttempts) {
      if (attempt.subject !== subject.code) continue;
      const key = toLocalDateKey(attempt.timestamp);
      const bucket = subjectByDay.get(key) ?? { correct: 0, wrong: 0 };
      if (attempt.correct) bucket.correct++;
      else bucket.wrong++;
      subjectByDay.set(key, bucket);
    }
    dailyOutcomesBySubject[subject.code] = dailyOutcomes30Days.map((day) => {
      const bucket = subjectByDay.get(day.dateKey);
      return {
        ...day,
        correct: bucket?.correct ?? 0,
        wrong: bucket?.wrong ?? 0,
      };
    });
  }

  const monthlyOutcomes12Months: DailyOutcomePoint[] = [];
  const monthlyOutcomesBySubject: Record<string, DailyOutcomePoint[]> = {};
  const monthKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  for (let offset = 11; offset >= 0; offset--) {
    const month = new Date(today.getFullYear(), today.getMonth() - offset, 1);
    const monthAttempts = firstAttempts.filter((attempt) => toLocalDateKey(attempt.timestamp).slice(0, 7) === monthKey(month));
    const correct = monthAttempts.filter((attempt) => attempt.correct).length;
    const wrong = monthAttempts.length - correct;
    const label = `${MONTH_NAMES[month.getMonth()]} ${month.getFullYear()}`;
    monthlyOutcomes12Months.push({
      dateKey: monthKey(month),
      label,
      shortLabel: MONTH_NAMES[month.getMonth()],
      correct,
      wrong,
    });
  }
  for (const subject of SUBJECT_CATALOG) {
    monthlyOutcomesBySubject[subject.code] = monthlyOutcomes12Months.map((month) => {
      const monthAttempts = firstAttempts.filter((attempt) =>
        attempt.subject === subject.code && toLocalDateKey(attempt.timestamp).slice(0, 7) === month.dateKey,
      );
      const correct = monthAttempts.filter((attempt) => attempt.correct).length;
      return { ...month, correct, wrong: monthAttempts.length - correct };
    });
  }

  const subjectBars: SubjectBarItem[] = SUBJECT_CATALOG.map((subject) => {
    const subjectQuestions = questions.filter((question) => question.subject === subject.code);
    const subjectAttempts = firstAttempts.filter((attempt) => attempt.subject === subject.code);
    const correct = subjectAttempts.filter((attempt) => attempt.correct).length;
    return {
      code: subject.code,
      name: subject.name,
      shortName: subject.shortName,
      questionCount: subjectQuestions.length,
      answered: subjectAttempts.length,
      correct,
      accuracy: subjectAttempts.length > 0 ? Math.round((correct / subjectAttempts.length) * 100) : null,
    };
  });

  const topicMap = new Map<string, { subject: string; topic: string; answered: number; correct: number; wrong: number }>();
  for (const attempt of firstAttempts) {
    const key = `${attempt.subject}::${attempt.topic}`;
    const entry = topicMap.get(key) ?? { subject: attempt.subject, topic: attempt.topic, answered: 0, correct: 0, wrong: 0 };
    entry.answered++;
    if (attempt.correct) entry.correct++;
    else entry.wrong++;
    topicMap.set(key, entry);
  }
  const weakestTopics = Array.from(topicMap.values())
    .filter((topic) => topic.answered >= 5)
    .map((topic) => ({ ...topic, accuracy: Math.round((topic.correct / topic.answered) * 100) }))
    .sort((a, b) => a.accuracy - b.accuracy || b.wrong - a.wrong || b.answered - a.answered)
    .slice(0, 3);
  const topicsInProgress = Array.from(topicMap.values())
    .filter((topic) => topic.answered > 0 && topic.answered < 5)
    .sort((a, b) => b.answered - a.answered || a.topic.localeCompare(b.topic))
    .slice(0, 3)
    .map(({ subject, topic, answered }) => ({ subject, topic, answered }));

  const questionById = new Map(questions.map((question) => [question.id, question]));
  const latestByQuestion = new Map<string, Attempt>();
  for (const attempt of graded) {
    const previous = latestByQuestion.get(attempt.questionId);
    if (!previous || attempt.timestamp >= previous.timestamp) latestByQuestion.set(attempt.questionId, attempt);
  }
  const mistakes: MistakeEntry[] = Array.from(latestByQuestion.values())
    .filter((attempt) => !attempt.correct && questionById.has(attempt.questionId))
    .map((attempt) => ({
      question: clone(questionById.get(attempt.questionId)!),
      selected: attempt.selected.slice(),
      timestamp: attempt.timestamp,
    }))
    .sort((a, b) => b.timestamp - a.timestamp);

  const attemptedQuestionIds = new Set(graded.map((attempt) => attempt.questionId));
  return {
    hasHistory: graded.length > 0,
    sampleHistoryExcluded: split.sampleHistoryExcluded,
    todayGoal: {
      target: DAILY_GOAL,
      answered: todayAttempts.length,
      correct: todayCorrect,
      wrong: todayWrong,
      squares: todaySquares,
    },
    currentStreak,
    accuracyThisWeek: weekAnswered > 0 ? Math.round((weekCorrect / weekAnswered) * 100) : null,
    activityGrid,
    activityMonths,
    dailyOutcomes30Days,
    dailyOutcomesBySubject,
    monthlyOutcomes12Months,
    monthlyOutcomesBySubject,
    questionBankCount: questions.length,
    subjectBars,
    weakestTopics,
    topicsInProgress,
    mistakes,
    unseenQuestionCount: questions.filter((question) => !attemptedQuestionIds.has(question.id)).length,
  };
}

function buildRecallDataInternal(
  questions: Question[],
  attempts: Attempt[],
  subjectFilter?: string,
): { groups: RecallGroup[]; emptySubjects: EmptySubjectInfo[] } {
  const lastStatusById: Record<string, 'correct' | 'wrong'> = {};
  const lastAnsweredAtById: Record<string, number> = {};

  for (const a of attempts) {
    if (a.skipped) continue;
    const ts = typeof a.timestamp === 'number' ? a.timestamp : 0;
    if (lastAnsweredAtById[a.questionId] == null || ts >= lastAnsweredAtById[a.questionId]) {
      lastStatusById[a.questionId] = a.correct ? 'correct' : 'wrong';
      lastAnsweredAtById[a.questionId] = ts;
    }
  }

  const groups: RecallGroup[] = [];
  const emptySubjects: EmptySubjectInfo[] = [];

  for (const sub of SUBJECT_CATALOG) {
    if (subjectFilter && subjectFilter !== 'ALL' && sub.code !== subjectFilter) continue;
    const subQs = questions.filter((q) => q.subject === sub.code);
    if (subQs.length === 0) {
      emptySubjects.push({ code: sub.code, name: sub.name, shortName: sub.shortName });
    } else {
      let correctCount = 0;
      let wrongCount = 0;
      const items: RecallItem[] = subQs.map((q, qIdx) => {
        const status = lastStatusById[q.id] || 'untried';
        if (status === 'correct') correctCount++;
        else if (status === 'wrong') wrongCount++;
        return {
          ...clone(q),
          indexInSubject: qIdx + 1,
          status,
          lastAnsweredAt: lastAnsweredAtById[q.id] || null,
        };
      });
      groups.push({
        code: sub.code,
        name: sub.name,
        shortName: sub.shortName,
        total: items.length,
        correctCount,
        wrongCount,
        untriedCount: items.length - correctCount - wrongCount,
        items,
      });
    }
  }

  return { groups, emptySubjects };
}

/* --------------------------------------------------------------------------
   Public Typed Async API (swap bodies with fetch('/api/...') later)
   -------------------------------------------------------------------------- */

export async function getSubjects(): Promise<SubjectsResponse> {
  await maybeInjectErrorOrDelay(140);
  if (getUrlStateOverride() === 'empty') {
    return {
      subjects: [],
      overall: { questionCount: 0, answered: 0, correct: 0, accuracy: null, uploadsCount: 0, reportsCount: 0 },
      weakestTopic: null,
    };
  }

  const questions = ensureSeeded();
  const attempts = ensureAttemptsSeeded(questions);
  const uploads = readStorage<UploadBatch[]>(STORAGE_KEYS.uploads, []);
  const reports = readStorage<QuestionReport[]>(STORAGE_KEYS.reports, []);

  const subjects = SUBJECT_CATALOG.map((sub) => {
    const subQs = questions.filter((q) => q.subject === sub.code);
    const subAttempts = attempts.filter((a) => a.subject === sub.code);
    const stats = computeAccuracyStats(subAttempts);
    const topicsSeen = new Set(subQs.map((q) => q.topic));
    return {
      ...sub,
      questionCount: subQs.length,
      topicCount: topicsSeen.size,
      mcqCount: subQs.filter((q) => q.type === 'MCQ').length,
      msqCount: subQs.filter((q) => q.type === 'MSQ').length,
      answered: stats.answered,
      correct: stats.correct,
      accuracy: stats.accuracy,
    };
  });

  const overallStats = computeAccuracyStats(attempts);
  return {
    subjects,
    overall: {
      questionCount: questions.length,
      answered: overallStats.answered,
      correct: overallStats.correct,
      accuracy: overallStats.accuracy,
      uploadsCount: uploads.length,
      reportsCount: reports.length,
    },
    weakestTopic: getWeakestTopicInternal(attempts),
  };
}

export async function getQuestions(filters?: {
  subject?: string;
  topic?: string;
  type?: QuestionFilterType;
}): Promise<Question[]> {
  await maybeInjectErrorOrDelay(100);
  if (getUrlStateOverride() === 'empty') {
    return [];
  }
  const questions = ensureSeeded();
  const f = filters || {};
  return clone(
    questions.filter((q) => {
      if (f.subject && f.subject !== 'ALL' && q.subject !== f.subject) return false;
      if (f.topic && f.topic !== 'ALL' && q.topic !== f.topic) return false;
      if (f.type && f.type !== 'MIXED' && q.type !== f.type) return false;
      return true;
    }),
  );
}

/** Read-only list of questions with no non-skipped personal attempt. */
export async function getUnseenQuestionIds(filters?: {
  subject?: string;
  topic?: string;
  type?: QuestionFilterType;
}): Promise<string[]> {
  await maybeInjectErrorOrDelay(80);
  if (getUrlStateOverride() === 'empty') return [];

  const storedQuestions = readStorage<Question[] | null>(STORAGE_KEYS.questions, null);
  const questions = Array.isArray(storedQuestions) ? storedQuestions : SEED_QUESTIONS;
  const storedAttempts = readStorage<Attempt[]>(STORAGE_KEYS.attempts, []);
  const personalAttempts = getUrlStateOverride() === 'dashboard-no-answers'
    ? []
    : getPersonalAttempts(storedAttempts).attempts;
  const attempted = new Set(personalAttempts.filter((attempt) => !attempt.skipped).map((attempt) => attempt.questionId));
  const f = filters || {};

  return shuffle(questions
    .filter((question) => {
      if (attempted.has(question.id)) return false;
      if (f.subject && f.subject !== 'ALL' && question.subject !== f.subject) return false;
      if (f.topic && f.topic !== 'ALL' && question.topic !== f.topic) return false;
      if (f.type && f.type !== 'MIXED' && question.type !== f.type) return false;
      return true;
    })
    .map((question) => question.id));
}

export async function getUploads(): Promise<UploadBatch[]> {
  await maybeInjectErrorOrDelay(120);
  if (getUrlStateOverride() === 'empty') {
    return [];
  }
  return clone(readStorage<UploadBatch[]>(STORAGE_KEYS.uploads, []));
}

export async function uploadNotes(
  payload: { fileName: string; fileSize: number; subject: string; noteType: string; topic?: string; subtopic?: string },
  onStage?: (stage: UploadStage) => void,
): Promise<UploadBatch> {
  if (getUrlStateOverride() === 'error') {
    await delay(260);
    throw new Error('Processing failed while reading the uploaded file. Check the file and try again.');
  }

  const stages: UploadStage[] = [
    { key: 'reading', label: 'Reading pages', detail: 'Extracting clean text, equations, and diagrams.', pct: 28, wait: 440 },
    { key: 'generating', label: 'Generating', detail: 'Drafting MCQ and MSQ items from key concepts.', pct: 62, wait: 560 },
    { key: 'checking', label: 'Checking', detail: 'Removing duplicates and ambiguous distractors.', pct: 88, wait: 480 },
    { key: 'done', label: 'Done', detail: 'Verified questions saved to your question bank.', pct: 100, wait: 200 },
  ];

  for (const stage of stages) {
    if (onStage) onStage(stage);
    await delay(stage.wait);
  }

  const questions = ensureSeeded();
  const pool = UPLOAD_POOLS[payload.subject] || [];
  const batchStamp = Date.now().toString(36).slice(-4);
  const sourceFile = payload.fileName || `${payload.subject}_notes.pdf`;
  const addCount = payload.noteType === 'rough' || payload.noteType === 'short' ? 2 : Math.min(3, pool.length);
  const existingStems = new Set(questions.map((q) => q.stem));

  let addedCount = 0;
  for (let p = 0; p < pool.length && addedCount < addCount; p++) {
    const tpl = pool[p];
    const stemText = existingStems.has(tpl.stem) ? `${tpl.stem} (from ${sourceFile})` : tpl.stem;
    questions.push({
      id: `${payload.subject.toLowerCase()}-up-${batchStamp}-${p + 1}`,
      subject: payload.subject,
      topic: tpl.topic,
      type: tpl.type,
      difficulty: tpl.difficulty,
      marks: tpl.marks ?? 1,
      stem: stemText,
      options: tpl.options.slice(),
      correct: tpl.correct.slice(),
      explanation: tpl.explanation,
      sourceHint: `Prototype sample from the built-in question bank · ${payload.noteType} note type · uploaded file contents were not read`,
    });
    addedCount++;
  }

  const droppedCount = pool.length === 0 ? 0 : payload.noteType === 'rough' ? 3 : payload.noteType === 'handwritten' ? 2 : 1;
  const dropReasons = pool.length === 0
    ? []
    : payload.noteType === 'rough'
      ? ['Unclear margin handwriting', 'Duplicate concept already in bank']
      : ['Overlapping distractor wording', 'Duplicate concept already in bank'];

  writeStorage(STORAGE_KEYS.questions, questions);

  const batch: UploadBatch = {
    id: `up-${Date.now()}`,
    fileName: sourceFile,
    fileSize: payload.fileSize || 0,
    subject: payload.subject,
    noteType: payload.noteType,
    ...(payload.topic ? { topic: payload.topic } : {}),
    ...(payload.subtopic ? { subtopic: payload.subtopic } : {}),
    addedCount,
    droppedCount,
    dropReasons,
    createdAt: new Date().toISOString(),
  };

  const uploads = readStorage<UploadBatch[]>(STORAGE_KEYS.uploads, []);
  uploads.unshift(batch);
  writeStorage(STORAGE_KEYS.uploads, uploads.slice(0, 12));

  return clone(batch);
}

// Shared quiz operations support persistent app storage or an isolated demo store.
type QuizStorage = {
  readStorage: typeof readStorage;
  writeStorage: typeof writeStorage;
  removeStorage: typeof removeStorage;
};

function createQuizOperations(storage: QuizStorage, ensureSeeded: () => Question[]) {
  const { readStorage, writeStorage, removeStorage } = storage;

  async function startQuiz(config: {
    questionIds?: string[];
    subject?: string;
    topic?: string;
    type?: QuestionFilterType;
    count?: number;
    label?: string;
    secondsPerQuestion?: 90 | 120 | 180;
  }): Promise<QuizSession> {
    await delay(110);
    const questions = ensureSeeded();
    let chosen: Question[];

    if (Array.isArray(config.questionIds) && config.questionIds.length > 0) {
      const idSet = new Set(config.questionIds);
      chosen = questions.filter((q) => idSet.has(q.id));
    } else {
      chosen = questions.filter((q) => {
        if (config.subject && config.subject !== 'ALL' && q.subject !== config.subject) return false;
        if (config.topic && config.topic !== 'ALL' && q.topic !== config.topic) return false;
        if (config.type && config.type !== 'MIXED' && q.type !== config.type) return false;
        return true;
      });
      chosen = shuffle(chosen);
      const limit = Math.max(1, Math.min(Number(config.count) || chosen.length, chosen.length));
      chosen = chosen.slice(0, limit);
    }

    if (chosen.length === 0) {
      throw new Error('No questions match those quiz settings.');
    }

    const now = Date.now();
    const session: QuizSession = {
      id: `quiz-${now}`,
      config: {
        subject: config.subject || 'ALL',
        topic: config.topic || 'ALL',
        type: config.type || 'MIXED',
        count: chosen.length,
        label: config.label || 'Practice session',
        secondsPerQuestion: config.secondsPerQuestion === 120 || config.secondsPerQuestion === 180
          ? config.secondsPerQuestion
          : 90,
      },
      questionIds: chosen.map((q) => q.id),
      currentIndex: 0,
      answers: {},
      questionElapsedSeconds: {},
      startedAt: now,
      lastSavedAt: now,
      completedAt: null,
      elapsedSeconds: 0,
    };

    writeStorage(STORAGE_KEYS.activeQuiz, session);
    return clone(session);
  }

  function saveQuestionElapsedSync(questionId: string, elapsedSeconds: number): QuizSession | null {
    const session = readStorage<QuizSession | null>(STORAGE_KEYS.activeQuiz, null);
    if (!session || !session.questionIds.includes(questionId)) return null;
    session.questionElapsedSeconds = session.questionElapsedSeconds || {};
    const safeSeconds = Math.max(0, Math.floor(Number(elapsedSeconds) || 0));
    session.questionElapsedSeconds[questionId] = safeSeconds;
    if (session.answers[questionId]?.submitted) {
      session.answers[questionId].elapsedSeconds = safeSeconds;
    }
    session.lastSavedAt = Date.now();
    writeStorage(STORAGE_KEYS.activeQuiz, session);
    return clone(session);
  }

  async function getUnfinishedQuiz(): Promise<UnfinishedQuizSummary | null> {
    await delay(40);
    if (getUrlStateOverride() === 'empty' || getUrlStateOverride() === 'dashboard-no-answers') return null;
    const session = readStorage<QuizSession | null>(STORAGE_KEYS.activeQuiz, null);
    return buildUnfinishedQuizSummary(session);
  }

  function saveQuizPositionSync(currentIndex: number): QuizSession | null {
    const session = readStorage<QuizSession | null>(STORAGE_KEYS.activeQuiz, null);
    if (!session || !Array.isArray(session.questionIds) || session.questionIds.length === 0) {
      return null;
    }
    const safeIdx = Math.max(0, Math.min(Number(currentIndex) || 0, session.questionIds.length - 1));
    session.currentIndex = safeIdx;
    session.lastSavedAt = Date.now();
    writeStorage(STORAGE_KEYS.activeQuiz, session);
    return clone(session);
  }

  async function saveQuizPosition(currentIndex: number): Promise<QuizSession | null> {
    await delay(30);
    return saveQuizPositionSync(currentIndex);
  }

  async function getActiveQuiz(): Promise<ActiveQuizPayload | null> {
    await maybeInjectErrorOrDelay(110);
    if (getUrlStateOverride() === 'empty') return null;
    const session = readStorage<QuizSession | null>(STORAGE_KEYS.activeQuiz, null);
    if (!session || !Array.isArray(session.questionIds) || session.questionIds.length === 0) {
      return null;
    }
    const allQs = ensureSeeded();
    const byId = new Map(allQs.map((q) => [q.id, q]));
    const questions = session.questionIds
      .map((id) => byId.get(id))
      .filter((q): q is Question => Boolean(q));
    if (questions.length === 0) return null;

    const resumeIdx = getFirstUnansweredIndex(session);
    const safeIdx = Math.max(0, Math.min(resumeIdx, questions.length - 1));
    if (session.currentIndex !== safeIdx) {
      session.currentIndex = safeIdx;
      session.lastSavedAt = Date.now();
      writeStorage(STORAGE_KEYS.activeQuiz, session);
    }

    const reports = readStorage<QuestionReport[]>(STORAGE_KEYS.reports, []);
    const reportedMap: Record<string, QuestionReport> = {};
    for (const r of reports) {
      reportedMap[r.questionId] = r;
    }

    return {
      session: clone(session),
      questions: clone(questions),
      reportedMap,
    };
  }

  async function submitAnswer(
    questionId: string,
    selectedIndexes: number[],
    currentIndex?: number,
    elapsedSeconds = 0,
  ): Promise<GradedResult> {
    await delay(80);
    const session = readStorage<QuizSession | null>(STORAGE_KEYS.activeQuiz, null);
    if (!session) throw new Error('Active quiz session not found.');

    const questions = ensureSeeded();
    const question = questions.find((q) => q.id === questionId);
    if (!question) throw new Error('Question not found.');

    const cleanSelected = normalizeIndexes(selectedIndexes);
    const isCorrect = sameIndexSet(cleanSelected, question.correct);
    const now = Date.now();

    session.answers[questionId] = {
      selected: cleanSelected,
      submitted: true,
      skipped: false,
      correct: isCorrect,
      answeredAt: now,
      elapsedSeconds: Math.max(0, Math.floor(elapsedSeconds)),
    };
    session.questionElapsedSeconds = { ...(session.questionElapsedSeconds || {}), [questionId]: Math.max(0, Math.floor(elapsedSeconds)) };
    if (typeof currentIndex === 'number' && !Number.isNaN(currentIndex)) {
      session.currentIndex = Math.max(0, Math.min(currentIndex, session.questionIds.length - 1));
    } else {
      const qPos = session.questionIds.indexOf(questionId);
      if (qPos >= 0) session.currentIndex = qPos;
    }
    session.lastSavedAt = now;
    writeStorage(STORAGE_KEYS.activeQuiz, session);

    const attempts = readStorage<Attempt[]>(STORAGE_KEYS.attempts, []);
    attempts.push({
      questionId: question.id,
      subject: question.subject,
      topic: question.topic,
      type: question.type,
      selected: cleanSelected,
      correct: isCorrect,
      skipped: false,
      timestamp: now,
    });
    writeStorage(STORAGE_KEYS.attempts, attempts);

    return {
      questionId,
      selected: cleanSelected,
      correctIndexes: question.correct.slice(),
      isCorrect,
      explanation: question.explanation,
      sourceHint: question.sourceHint,
    };
  }

  async function skipQuestion(questionId: string, elapsedSeconds = 0): Promise<QuizSession> {
    await delay(50);
    const session = readStorage<QuizSession | null>(STORAGE_KEYS.activeQuiz, null);
    if (!session) throw new Error('Active quiz session not found.');

    session.answers[questionId] = {
      selected: [],
      submitted: true,
      skipped: true,
      correct: false,
      answeredAt: Date.now(),
      elapsedSeconds: Math.max(0, Math.floor(elapsedSeconds)),
    };
    session.questionElapsedSeconds = { ...(session.questionElapsedSeconds || {}), [questionId]: Math.max(0, Math.floor(elapsedSeconds)) };
    if (session.currentIndex < session.questionIds.length - 1) {
      session.currentIndex += 1;
    }
    session.lastSavedAt = Date.now();
    writeStorage(STORAGE_KEYS.activeQuiz, session);
    return clone(session);
  }

  async function advanceQuiz(): Promise<{ done: boolean; session: QuizSession } | null> {
    const session = readStorage<QuizSession | null>(STORAGE_KEYS.activeQuiz, null);
    if (!session) return null;
    if (session.currentIndex < session.questionIds.length - 1) {
      session.currentIndex += 1;
      session.lastSavedAt = Date.now();
      writeStorage(STORAGE_KEYS.activeQuiz, session);
      return { done: false, session: clone(session) };
    }
    return { done: true, session: clone(session) };
  }

  async function finishQuiz(): Promise<QuizResult> {
    await delay(80);
    const session = readStorage<QuizSession | null>(STORAGE_KEYS.activeQuiz, null);
    if (!session) throw new Error('No active quiz session to finish.');

    const allQs = ensureSeeded();
    const byId = new Map(allQs.map((q) => [q.id, q]));

    const items: QuizResultItem[] = session.questionIds
      .map((id): QuizResultItem | null => {
        const q = byId.get(id);
        if (!q) return null;
        const ans = session.answers[id];
        if (!ans || !ans.submitted) {
          return {
            question: q,
            selected: [],
            skipped: false,
            untried: true,
            correct: false,
            elapsedSeconds: session.questionElapsedSeconds?.[id],
          };
        }
        if (ans.skipped) {
          return { question: q, selected: [], skipped: true, untried: false, correct: false, elapsedSeconds: ans.elapsedSeconds };
        }
        return {
          question: q,
          selected: ans.selected || [],
          skipped: false,
          untried: false,
          correct: !!ans.correct,
          elapsedSeconds: ans.elapsedSeconds,
        };
      })
      .filter((item): item is QuizResultItem => item !== null);

    const correctCount = items.filter((it) => !it.untried && !it.skipped && it.correct).length;
    const wrongCount = items.filter((it) => !it.untried && !it.skipped && !it.correct).length;
    const skippedCount = items.filter((it) => it.skipped).length;
    const untriedCount = items.filter((it) => it.untried).length;
    const answeredCount = correctCount + wrongCount;
    const elapsedSeconds = Math.max(1, Math.round((Date.now() - session.startedAt) / 1000));

    const result: QuizResult = {
      id: session.id,
      config: session.config,
      total: items.length,
      answeredCount,
      correctCount,
      wrongCount,
      skippedCount,
      untriedCount,
      endedEarly: untriedCount > 0,
      accuracy: answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : null,
      elapsedSeconds,
      completedAt: new Date().toISOString(),
      items,
    };

    writeStorage(STORAGE_KEYS.lastResult, result);
    removeStorage(STORAGE_KEYS.activeQuiz);
    return clone(result);
  }

  async function getLastResult(): Promise<QuizResult | null> {
    await maybeInjectErrorOrDelay(120);
    if (getUrlStateOverride() === 'empty') return null;
    const result = readStorage<QuizResult | null>(STORAGE_KEYS.lastResult, null);
    return result ? clone(result) : null;
  }

  async function reportQuestion(questionId: string, reason: string): Promise<QuestionReport> {
    await delay(100);
    const reports = readStorage<QuestionReport[]>(STORAGE_KEYS.reports, []);
    const entry: QuestionReport = {
      questionId,
      reason: (reason || 'Flagged for review').trim(),
      createdAt: new Date().toISOString(),
    };
    const existingIndex = reports.findIndex((r) => r.questionId === questionId);
    if (existingIndex >= 0) {
      reports[existingIndex] = entry;
    } else {
      reports.push(entry);
    }
    writeStorage(STORAGE_KEYS.reports, reports);
    return clone(entry);
  }

  async function getReports(): Promise<QuestionReport[]> {
    await delay(40);
    return clone(readStorage<QuestionReport[]>(STORAGE_KEYS.reports, []));
  }

  return { startQuiz, saveQuestionElapsedSync, getUnfinishedQuiz, saveQuizPositionSync, saveQuizPosition, getActiveQuiz, submitAnswer, skipQuestion, advanceQuiz, finishQuiz, getLastResult, reportQuestion, getReports };
}

export const { startQuiz, saveQuestionElapsedSync, getUnfinishedQuiz, saveQuizPositionSync, saveQuizPosition, getActiveQuiz, submitAnswer, skipQuestion, advanceQuiz, finishQuiz, getLastResult, reportQuestion, getReports } =
  createQuizOperations({ readStorage, writeStorage, removeStorage }, ensureSeeded);

// Demo sessions never read or write the app's saved questions, attempts or quiz.
export function createDemoQuizApi() {
  const values = new Map<string, unknown>();
  const storage: QuizStorage = {
    readStorage: <T>(key: string, fallback: T): T =>
      values.has(key) ? clone(values.get(key) as T) : fallback,
    writeStorage: <T>(key: string, value: T) => { values.set(key, clone(value)); },
    removeStorage: (key: string) => { values.delete(key); },
  };
  const questions = SEED_QUESTIONS.map((q) => ({ ...q, marks: q.marks ?? 1 }));
  const operations = createQuizOperations(storage, () => clone(questions));
  return {
    ...operations,
    resetDemo: () => { values.clear(); },
    async getQuestions(filters?: { subject?: string; topic?: string; type?: QuestionFilterType }) {
      return clone(questions.filter((q) =>
        (!filters?.subject || filters.subject === 'ALL' || q.subject === filters.subject) &&
        (!filters?.topic || filters.topic === 'ALL' || q.topic === filters.topic) &&
        (!filters?.type || filters.type === 'MIXED' || q.type === filters.type)));
    },
    async getSubjects(): Promise<SubjectsResponse> {
      const attempts = storage.readStorage<Attempt[]>(STORAGE_KEYS.attempts, []);
      const stats = computeAccuracyStats(attempts);
      return {
        subjects: SUBJECT_CATALOG.map((subject) => {
          const qs = questions.filter((q) => q.subject === subject.code);
          const sub = computeAccuracyStats(attempts.filter((a) => a.subject === subject.code));
          return {
            ...subject, questionCount: qs.length, topicCount: new Set(qs.map((q) => q.topic)).size,
            mcqCount: qs.filter((q) => q.type === 'MCQ').length,
            msqCount: qs.filter((q) => q.type === 'MSQ').length,
            answered: sub.answered, correct: sub.correct, accuracy: sub.accuracy,
          };
        }),
        overall: { questionCount: questions.length, answered: stats.answered, correct: stats.correct,
          accuracy: stats.accuracy, uploadsCount: 0, reportsCount: storage.readStorage<QuestionReport[]>(STORAGE_KEYS.reports, []).length },
        weakestTopic: getWeakestTopicInternal(attempts),
      };
    },
    async getUnseenQuestionIds() {
      const attempts = storage.readStorage<Attempt[]>(STORAGE_KEYS.attempts, []);
      const seen = new Set(attempts.filter((a) => !a.skipped).map((a) => a.questionId));
      return questions.filter((q) => !seen.has(q.id)).map((q) => q.id);
    },
  };
}

export async function getDashboardData(): Promise<DashboardData> {
  await maybeInjectErrorOrDelay(100);
  const emptyPersonal = buildPersonalDashboardData([], []);
  const emptyDashboard: DashboardData = {
    hasHistory: false,
    todayGoal: { target: DAILY_GOAL, answered: 0, correct: 0, wrong: 0, squares: [] },
    summary: { questionsThisWeek: 0, accuracyThisWeek: null, currentStreak: 0 },
    activityGrid: [],
    activityMonths: [],
    accuracy30Days: [],
    subjectBars: [],
    weakestTopics: [],
    personal: emptyPersonal,
  };
  if (getUrlStateOverride() === 'empty') {
    return emptyDashboard;
  }

  if (getUrlStateOverride() === 'dashboard-no-answers') {
    const storedQuestions = readStorage<Question[] | null>(STORAGE_KEYS.questions, null);
    return {
      ...emptyDashboard,
      personal: buildPersonalDashboardData(Array.isArray(storedQuestions) ? storedQuestions : [], []),
    };
  }

  const questions = ensureSeeded();
  const attempts = ensureAttemptsSeeded(questions);
  const graded = attempts.filter((a) => !a.skipped);

  if (graded.length === 0) {
    return {
      ...emptyDashboard,
      personal: buildPersonalDashboardData(questions, attempts),
    };
  }

  const byDay = new Map<string, { count: number; correct: number }>();
  for (const a of graded) {
    const key = toLocalDateKey(a.timestamp || Date.now());
    const bucket = byDay.get(key) ?? { count: 0, correct: 0 };
    bucket.count++;
    if (a.correct) bucket.correct++;
    byDay.set(key, bucket);
  }

  const today = startOfLocalDay(new Date());
  const todayKey = toLocalDateKey(today);

  let weekCount = 0;
  let weekCorrect = 0;
  for (let w = 0; w < 7; w++) {
    const bucket = byDay.get(toLocalDateKey(addDays(today, -w)));
    if (bucket) {
      weekCount += bucket.count;
      weekCorrect += bucket.correct;
    }
  }

  let currentStreak = 0;
  const cursorOffset = byDay.has(todayKey) ? 0 : 1;
  for (let st = cursorOffset; st < 365; st++) {
    const bucket = byDay.get(toLocalDateKey(addDays(today, -st)));
    if (bucket && bucket.count > 0) currentStreak++;
    else break;
  }

  const todayDow = today.getDay();
  const endSaturday = addDays(today, 6 - todayDow);
  const totalWeeks = 26;
  const gridStart = addDays(endSaturday, -(totalWeeks * 7 - 1));
  const threeMonthsStart = addDays(gridStart, 13 * 7);

  const activityGrid: ActivityCell[] = [];
  const activityMonths: ActivityMonth[] = [];
  let lastMonthShown = -1;

  for (let col = 0; col < totalWeeks; col++) {
    const colFirstDay = addDays(gridStart, col * 7);
    const m = colFirstDay.getMonth();
    if (m !== lastMonthShown && colFirstDay <= today) {
      activityMonths.push({
        colIndex: col,
        label: MONTH_NAMES[m],
        inLast3Months: colFirstDay >= threeMonthsStart,
      });
      lastMonthShown = m;
    }
    for (let row = 0; row < 7; row++) {
      const d = addDays(gridStart, col * 7 + row);
      const dKey = toLocalDateKey(d);
      const isFuture = d > today;
      const bucket = !isFuture ? byDay.get(dKey) : undefined;
      const cnt = bucket ? bucket.count : 0;
      const cor = bucket ? bucket.correct : 0;
      let level: 0 | 1 | 2 | 3 | 4 = 0;
      if (cnt >= 1 && cnt <= 2) level = 1;
      else if (cnt >= 3 && cnt <= 4) level = 2;
      else if (cnt >= 5 && cnt <= 6) level = 3;
      else if (cnt >= 7) level = 4;

      activityGrid.push({
        dateKey: dKey,
        label: formatDateLabel(d),
        col,
        row,
        count: cnt,
        correct: cor,
        accuracy: cnt > 0 ? Math.round((cor / cnt) * 100) : null,
        level,
        isFuture,
        inLast3Months: d >= threeMonthsStart,
      });
    }
  }

  const accuracy30Days: AccuracyDayPoint[] = [];
  for (let d30 = 29; d30 >= 0; d30--) {
    const day30 = addDays(today, -d30);
    const k30 = toLocalDateKey(day30);
    const b30 = byDay.get(k30);
    accuracy30Days.push({
      dateKey: k30,
      label: formatDateLabel(day30),
      shortLabel: formatShortDateLabel(day30),
      count: b30 ? b30.count : 0,
      correct: b30 ? b30.correct : 0,
      accuracy: b30 && b30.count > 0 ? Math.round((b30.correct / b30.count) * 100) : null,
    });
  }

  const todayAttempts = graded
    .filter((a) => toLocalDateKey(a.timestamp || 0) === todayKey)
    .sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
  const todayCorrect = todayAttempts.filter((a) => a.correct).length;
  const todayWrong = todayAttempts.length - todayCorrect;
  const visibleToday = todayAttempts.slice(0, DAILY_GOAL);

  const todaySquares = Array.from({ length: DAILY_GOAL }, (_, sq) => {
    const item = visibleToday[sq];
    if (item) {
      return {
        index: sq + 1,
        status: item.correct ? ('correct' as const) : ('wrong' as const),
        subject: item.subject,
        topic: item.topic,
      };
    }
    return { index: sq + 1, status: 'remaining' as const, subject: null, topic: null };
  });

  const subjectBars: SubjectBarItem[] = SUBJECT_CATALOG.map((sub) => {
    const subQs = questions.filter((q) => q.subject === sub.code);
    const subAttempts = graded.filter((a) => a.subject === sub.code);
    const subCorrect = subAttempts.filter((a) => a.correct).length;
    return {
      code: sub.code,
      name: sub.name,
      shortName: sub.shortName,
      questionCount: subQs.length,
      answered: subAttempts.length,
      correct: subCorrect,
      accuracy: subAttempts.length > 0 ? Math.round((subCorrect / subAttempts.length) * 100) : null,
    };
  });

  const topicStats = new Map<
    string,
    { subject: string; topic: string; answered: number; correct: number; wrong: number }
  >();
  for (const ga of graded) {
    const key = `${ga.subject}::${ga.topic}`;
    const entry = topicStats.get(key) ?? {
      subject: ga.subject,
      topic: ga.topic,
      answered: 0,
      correct: 0,
      wrong: 0,
    };
    entry.answered++;
    if (ga.correct) entry.correct++;
    else entry.wrong++;
    topicStats.set(key, entry);
  }

  const weakestTopics = Array.from(topicStats.values())
    .map((entry) => ({
      ...entry,
      accuracy: Math.round((entry.correct / entry.answered) * 100),
    }))
    .sort((a, b) => {
      if (a.accuracy !== b.accuracy) return a.accuracy - b.accuracy;
      if (b.wrong !== a.wrong) return b.wrong - a.wrong;
      return b.answered - a.answered;
    })
    .slice(0, 3);

  return {
    hasHistory: true,
    todayGoal: {
      target: DAILY_GOAL,
      answered: todayAttempts.length,
      correct: todayCorrect,
      wrong: todayWrong,
      squares: todaySquares,
    },
    summary: {
      questionsThisWeek: weekCount,
      accuracyThisWeek: weekCount > 0 ? Math.round((weekCorrect / weekCount) * 100) : null,
      currentStreak,
    },
    activityGrid,
    activityMonths,
    accuracy30Days,
    subjectBars,
    weakestTopics,
    personal: buildPersonalDashboardData(questions, attempts),
  };
}

export async function getProgress(subjectFilter: string): Promise<ProgressResponse> {
  await maybeInjectErrorOrDelay(130);
  if (getUrlStateOverride() === 'empty') {
    return {
      subjects: [],
      topics: [],
      mistakes: [],
      recallGroups: [],
      emptySubjects: [],
      overall: { answered: 0, correct: 0, accuracy: null, reportsCount: 0, mistakesCount: 0 },
    };
  }

  const questions = ensureSeeded();
  const attempts = ensureAttemptsSeeded(questions);
  const reports = readStorage<QuestionReport[]>(STORAGE_KEYS.reports, []);

  const filteredQs = questions.filter((q) => !subjectFilter || subjectFilter === 'ALL' || q.subject === subjectFilter);
  const filteredAttempts = attempts.filter((a) => !subjectFilter || subjectFilter === 'ALL' || a.subject === subjectFilter);
  const qById = new Map(questions.map((q) => [q.id, q]));

  const latestById = new Map<string, Attempt>();
  for (const att of attempts) {
    if (att.skipped) continue;
    const prev = latestById.get(att.questionId);
    const attTime = typeof att.timestamp === 'number' ? att.timestamp : 0;
    const prevTime = prev && typeof prev.timestamp === 'number' ? prev.timestamp : -1;
    if (!prev || attTime >= prevTime) {
      latestById.set(att.questionId, att);
    }
  }

  const allMistakes: MistakeEntry[] = [];
  for (const latestAtt of latestById.values()) {
    if (latestAtt.correct) continue;
    const mq = qById.get(latestAtt.questionId);
    if (!mq) continue;
    allMistakes.push({
      question: clone(mq),
      selected: Array.isArray(latestAtt.selected) ? latestAtt.selected.slice() : [],
      timestamp: typeof latestAtt.timestamp === 'number' ? latestAtt.timestamp : 0,
    });
  }
  allMistakes.sort((a, b) => b.timestamp - a.timestamp);

  const mistakes = allMistakes.filter(
    (m) => !subjectFilter || subjectFilter === 'ALL' || m.question.subject === subjectFilter,
  );

  const topicMap = new Map<string, TopicProgressRow>();
  for (const q of filteredQs) {
    const key = `${q.subject}::${q.topic}`;
    const row = topicMap.get(key) ?? {
      subject: q.subject,
      topic: q.topic,
      questionCount: 0,
      answered: 0,
      correct: 0,
      wrong: 0,
      accuracy: null,
    };
    row.questionCount++;
    topicMap.set(key, row);
  }

  for (const a of filteredAttempts) {
    if (a.skipped) continue;
    const key = `${a.subject}::${a.topic}`;
    const row = topicMap.get(key) ?? {
      subject: a.subject,
      topic: a.topic,
      questionCount: 0,
      answered: 0,
      correct: 0,
      wrong: 0,
      accuracy: null,
    };
    row.answered++;
    if (a.correct) row.correct++;
    else row.wrong++;
    topicMap.set(key, row);
  }

  const topics = Array.from(topicMap.values()).map((row) => ({
    ...row,
    accuracy: row.answered > 0 ? Math.round((row.correct / row.answered) * 100) : null,
  }));

  topics.sort((a, b) => {
    if (a.accuracy !== null && b.accuracy !== null) {
      if (a.accuracy !== b.accuracy) return a.accuracy - b.accuracy;
      return b.wrong - a.wrong;
    }
    if (a.accuracy !== null) return -1;
    if (b.accuracy !== null) return 1;
    return a.topic.localeCompare(b.topic);
  });

  const overallStats = computeAccuracyStats(filteredAttempts);
  const recallData = buildRecallDataInternal(questions, attempts, subjectFilter);

  return {
    subjects: SUBJECT_CATALOG.map((s) => ({
      code: s.code,
      count: questions.filter((q) => q.subject === s.code).length,
    })),
    topics,
    mistakes,
    recallGroups: clone(recallData.groups),
    emptySubjects: clone(recallData.emptySubjects),
    overall: {
      answered: overallStats.answered,
      correct: overallStats.correct,
      accuracy: overallStats.accuracy,
      reportsCount: reports.length,
      mistakesCount: allMistakes.length,
    },
  };
}

export async function resetProgress(): Promise<{ ok: true }> {
  await delay(100);
  removeStorage(STORAGE_KEYS.attempts);
  removeStorage(STORAGE_KEYS.lastResult);
  removeStorage(STORAGE_KEYS.activeQuiz);
  removeStorage(STORAGE_KEYS.reports);
  try {
    window.localStorage.setItem(STORAGE_KEYS.historySeeded, 'cleared');
  } catch {
    /* ignore storage errors */
  }
  return { ok: true };
}
