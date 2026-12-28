import type { Question, QuizResultItem } from '../types';

export interface QuizMarksSummary {
  maximum: number;
  earned: number;
  lost: number;
  net: number;
  usesFallbackMarks: boolean;
}

export function marksForQuestion(question: Question): number {
  return typeof question.marks === 'number' && Number.isFinite(question.marks) && question.marks > 0
    ? question.marks
    : 1;
}

export function questionHasProvidedMarks(question: Question): boolean {
  return typeof question.marks === 'number' && Number.isFinite(question.marks) && question.marks > 0;
}

export function formatMark(value: number): string {
  const rounded = Math.abs(value) < 0.005 ? 0 : value;
  const sign = rounded < 0 ? '−' : '';
  return `${sign}${Math.abs(rounded).toFixed(2)}`;
}

export function formatQuestionMark(value: number): string {
  return Number.isInteger(value) ? String(value) : formatMark(value);
}

export function calculateQuizMarks(items: QuizResultItem[]): QuizMarksSummary {
  let maximum = 0;
  let earned = 0;
  let lost = 0;
  let usesFallbackMarks = false;

  for (const item of items) {
    const marks = marksForQuestion(item.question);
    maximum += marks;
    if (!questionHasProvidedMarks(item.question)) usesFallbackMarks = true;

    if (item.correct) {
      earned += marks;
    } else if (!item.skipped && !item.untried && item.question.type === 'MCQ') {
      lost += marks / 3;
    }
  }

  return { maximum, earned, lost, net: earned - lost, usesFallbackMarks };
}
