export function formatDuration(totalSeconds: number): string {
  const sec = Math.max(0, Math.round(Number(totalSeconds) || 0));
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function formatBytes(bytes: number): string {
  const b = Number(bytes) || 0;
  if (b === 0) return '0 KB';
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatShortDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
}

export function optionLetter(idx: number): string {
  return ['A', 'B', 'C', 'D'][idx] || String(idx + 1);
}

export function shuffleIndexes(length: number): number[] {
  const order = Array.from({ length }, (_, i) => i);
  for (let j = order.length - 1; j > 0; j--) {
    const k = Math.floor(Math.random() * (j + 1));
    [order[j], order[k]] = [order[k], order[j]];
  }
  return order;
}

export function toDisplayLetters(origIndexes: number[], order: number[]): string {
  const displayPos: number[] = [];
  for (const origIdx of origIndexes) {
    const pos = order.indexOf(origIdx);
    if (pos !== -1) displayPos.push(pos);
  }
  displayPos.sort((a, b) => a - b);
  return displayPos.map(optionLetter).join(', ');
}
