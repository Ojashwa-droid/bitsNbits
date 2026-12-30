export function normalizeIndexes(values: number[]): number[] {
  return [...new Set(values.filter(Number.isFinite))].sort((a, b) => a - b);
}

export function sameIndexSet(a: number[], b: number[]): boolean {
  const left = normalizeIndexes(a);
  const right = normalizeIndexes(b);
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

export function answerLettersToIndexes(answers: string[]): number[] {
  return answers.map((answer) => answer.charCodeAt(0) - 65);
}
