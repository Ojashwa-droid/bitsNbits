export type QuestionType = 'MCQ' | 'MSQ';
export type QuestionFilterType = 'MIXED' | QuestionType;
export type QuizTimeLimit = 60 | 90 | 120 | 180;
export type Difficulty = 'Easy' | 'Medium' | 'Hard';
export type StateOverride = '' | 'loading' | 'empty' | 'error' | 'dashboard-no-answers';
export type ThemePreference = 'light' | 'dark' | 'system';
export type EffectiveTheme = 'light' | 'dark';

export interface SubjectInfo {
  code: string;
  name: string;
  shortName: string;
  description: string;
}

export interface NoteTypeOption {
  id: string;
  label: string;
}

export interface Question {
  id: string;
  subject: string;
  topic: string;
  type: QuestionType;
  /** Optional mark value supplied by a question source. Missing values use 1 mark. */
  marks?: number;
  difficulty: Difficulty;
  stem: string;
  options: string[];
  correct: number[];
  explanation: string;
  sourceHint: string;
  subtopic?: string;
  conceptLabel?: string;
  source?: {
    year: number;
    set?: number;
    questionNumber: number;
    page: number;
  };
}

export interface QuestionPoolTemplate {
  topic: string;
  type: QuestionType;
  marks?: number;
  difficulty: Difficulty;
  stem: string;
  options: string[];
  correct: number[];
  explanation: string;
}

export interface Attempt {
  questionId: string;
  subject: string;
  topic: string;
  type: QuestionType;
  selected: number[];
  correct: boolean;
  skipped: boolean;
  timestamp: number;
}

export interface UploadBatch {
  id: string;
  fileName: string;
  fileSize: number;
  subject: string;
  noteType: string;
  topic?: string;
  subtopic?: string;
  addedCount: number;
  droppedCount: number;
  dropReasons: string[];
  createdAt: string;
}

export interface UploadStage {
  key: 'reading' | 'generating' | 'checking' | 'done';
  label: string;
  detail: string;
  pct: number;
  wait: number;
}

export interface QuizAnswerState {
  selected: number[];
  submitted: boolean;
  skipped: boolean;
  correct: boolean;
  answeredAt?: number;
  elapsedSeconds?: number;
}

export interface QuizConfig {
  subject: string;
  topic: string;
  subtopic?: string;
  type: QuestionFilterType;
  count: number;
  label: string;
  secondsPerQuestion?: QuizTimeLimit;
}

export interface QuizSession {
  id: string;
  config: QuizConfig;
  questionIds: string[];
  currentIndex: number;
  answers: Record<string, QuizAnswerState>;
  questionElapsedSeconds?: Record<string, number>;
  startedAt: number;
  lastSavedAt: number;
  completedAt: number | null;
  elapsedSeconds: number;
}

export interface UnfinishedQuizSummary {
  id: string;
  currentIndex: number;
  currentQuestionNumber: number;
  total: number;
  answeredCount: number;
  skippedCount: number;
  untriedCount: number;
  label: string;
  startedAt: number;
  lastSavedAt: number;
}

export interface QuestionReport {
  questionId: string;
  reason: string;
  createdAt: string;
}

export interface ActiveQuizPayload {
  session: QuizSession;
  questions: Question[];
  reportedMap: Record<string, QuestionReport>;
}

export interface GradedResult {
  questionId: string;
  selected: number[];
  correctIndexes: number[];
  isCorrect: boolean;
  explanation: string;
  sourceHint: string;
}

export interface QuizResultItem {
  question: Question;
  selected: number[];
  skipped: boolean;
  untried: boolean;
  correct: boolean;
  elapsedSeconds?: number;
}

export interface QuizResult {
  id: string;
  config: QuizConfig;
  total: number;
  answeredCount: number;
  correctCount: number;
  wrongCount: number;
  skippedCount: number;
  untriedCount: number;
  endedEarly: boolean;
  accuracy: number | null;
  elapsedSeconds: number;
  completedAt: string;
  items: QuizResultItem[];
}

export interface SubjectStats {
  code: string;
  name: string;
  shortName: string;
  description: string;
  questionCount: number;
  topicCount: number;
  mcqCount: number;
  msqCount: number;
  answered: number;
  correct: number;
  accuracy: number | null;
}

export interface WeakestTopicSummary {
  subject: string;
  topic: string;
  answered: number;
  correct: number;
  wrong?: number;
  accuracy: number;
}

export interface SubjectsResponse {
  subjects: SubjectStats[];
  overall: {
    questionCount: number;
    answered: number;
    correct: number;
    accuracy: number | null;
    uploadsCount: number;
    reportsCount: number;
  };
  weakestTopic: WeakestTopicSummary | null;
}

export interface TopicProgressRow {
  subject: string;
  topic: string;
  questionCount: number;
  answered: number;
  correct: number;
  wrong: number;
  accuracy: number | null;
}

export interface MistakeEntry {
  question: Question;
  selected: number[];
  timestamp: number;
}

export interface RecallItem extends Question {
  indexInSubject: number;
  status: 'correct' | 'wrong' | 'untried';
  lastAnsweredAt: number | null;
}

export interface RecallGroup {
  code: string;
  name: string;
  shortName: string;
  total: number;
  correctCount: number;
  wrongCount: number;
  untriedCount: number;
  items: RecallItem[];
}

export interface EmptySubjectInfo {
  code: string;
  name: string;
  shortName: string;
}

export interface ProgressResponse {
  subjects: Array<{ code: string; count: number }>;
  topics: TopicProgressRow[];
  mistakes: MistakeEntry[];
  recallGroups: RecallGroup[];
  emptySubjects: EmptySubjectInfo[];
  overall: {
    answered: number;
    correct: number;
    accuracy: number | null;
    reportsCount: number;
    mistakesCount: number;
  };
}

export interface TodaySquare {
  index: number;
  status: 'correct' | 'wrong' | 'remaining';
  subject: string | null;
  topic: string | null;
}

export interface TodayGoalData {
  target: number;
  answered: number;
  correct: number;
  wrong: number;
  squares: TodaySquare[];
}

export interface ActivityCell {
  dateKey: string;
  label: string;
  col: number;
  row: number;
  count: number;
  correct: number;
  accuracy: number | null;
  level: 0 | 1 | 2 | 3 | 4;
  isFuture: boolean;
  inLast3Months: boolean;
}

export interface ActivityMonth {
  colIndex: number;
  label: string;
  inLast3Months: boolean;
  dateKey?: string;
  weekCount?: number;
}

export interface AccuracyDayPoint {
  dateKey: string;
  label: string;
  shortLabel: string;
  count: number;
  correct: number;
  accuracy: number | null;
}

export interface DailyOutcomePoint {
  dateKey: string;
  label: string;
  shortLabel: string;
  correct: number;
  wrong: number;
}

export interface SubjectBarItem {
  code: string;
  name: string;
  shortName: string;
  questionCount: number;
  answered: number;
  correct: number;
  accuracy: number | null;
}

export interface DashboardData {
  hasHistory: boolean;
  todayGoal: TodayGoalData;
  summary: {
    questionsThisWeek: number;
    accuracyThisWeek: number | null;
    currentStreak: number;
  };
  activityGrid: ActivityCell[];
  activityMonths: ActivityMonth[];
  accuracy30Days: AccuracyDayPoint[];
  subjectBars: SubjectBarItem[];
  weakestTopics: Array<{
    subject: string;
    topic: string;
    answered: number;
    correct: number;
    wrong: number;
    accuracy: number;
  }>;
  personal: {
    hasHistory: boolean;
    sampleHistoryExcluded: boolean;
    todayGoal: TodayGoalData;
    currentStreak: number;
    accuracyThisWeek: number | null;
    activityGrid: ActivityCell[];
    activityMonths: ActivityMonth[];
    dailyOutcomes30Days: DailyOutcomePoint[];
    dailyOutcomesBySubject: Record<string, DailyOutcomePoint[]>;
    monthlyOutcomes12Months: DailyOutcomePoint[];
    monthlyOutcomesBySubject: Record<string, DailyOutcomePoint[]>;
    questionBankCount: number;
    subjectBars: SubjectBarItem[];
    weakestTopics: Array<{
      subject: string;
      topic: string;
      answered: number;
      correct: number;
      wrong: number;
      accuracy: number;
    }>;
    topicsInProgress: Array<{
      subject: string;
      topic: string;
      answered: number;
    }>;
    mistakes: MistakeEntry[];
    unseenQuestionCount: number;
  };
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  invited: boolean;
}

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated' | 'not_invited';
