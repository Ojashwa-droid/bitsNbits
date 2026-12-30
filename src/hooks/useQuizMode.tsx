import { createContext, useContext, useState, type ReactNode } from 'react';
import * as quizApi from '../api';

type QuizApi = Pick<typeof quizApi,
  'getSubjects' | 'getQuestions' | 'getUnseenQuestionIds' | 'getUnfinishedQuiz' |
  'startQuiz' | 'saveQuestionElapsedSync' | 'saveQuizPositionSync' | 'saveQuizPosition' |
  'getActiveQuiz' | 'submitAnswer' | 'skipQuestion' | 'advanceQuiz' | 'finishQuiz' |
  'getLastResult' | 'reportQuestion'>;

const QuizModeContext = createContext<{ api: QuizApi; base: string; isDemo: boolean; resetDemo?: () => void }>({
  api: quizApi, base: '/quiz', isDemo: false,
});

export function DemoQuizProvider({ children }: { children: ReactNode }) {
  const [api] = useState(quizApi.createDemoQuizApi);
  return <QuizModeContext.Provider value={{ api, base: '/demo', isDemo: true, resetDemo: api.resetDemo }}>{children}</QuizModeContext.Provider>;
}

export function useQuizMode() {
  return useContext(QuizModeContext);
}
