export function formatProgressPointLabel(
  label: string,
  correct: number,
  wrong: number,
): string {
  const total = correct + wrong;
  if (total === 0) return `${label} · No answers`;

  const accuracy = Math.round((correct / total) * 100);
  return `${label} · ${accuracy}% accuracy\n${correct} correct · ${wrong} wrong`;
}

export function getProgressTickIndexes(
  length: number,
  xStep: number,
  monthly: boolean,
  firstDailyLabel = '',
): number[] {
  if (length <= 0) return [];

  if (monthly) {
    const cadence = window.innerWidth >= 900 ? 1 : window.innerWidth < 400 ? 3 : 2;
    return Array.from({ length }, (_, index) => index).filter(
      (index) => (length - 1 - index) % cadence === 0,
    );
  }

  if (length === 7) {
    const estimatedLabelWidth = Math.max(firstDailyLabel.length * 7.2, 'Today'.length * 7.2);
    if (xStep >= estimatedLabelWidth + 6) {
      return Array.from({ length }, (_, index) => index);
    }
  }

  if (length === 30) {
    return window.innerWidth >= 900
      ? [0, 7, 14, 21, length - 1]
      : [0, Math.floor((length - 1) / 2), length - 1];
  }

  if (length >= 3) return [0, Math.floor((length - 1) / 2), length - 1];
  return Array.from({ length }, (_, index) => index);
}
