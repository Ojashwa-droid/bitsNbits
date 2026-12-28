import type { CSSProperties, ReactNode } from 'react';

export interface FloatingChartTooltipState {
  content: ReactNode;
  left: number;
  top: number;
}

export function pointerTooltip(
  content: ReactNode,
  clientX: number,
  clientY: number,
  placement: 'pointer' | 'above' | 'side',
  boundary?: Element | null,
): FloatingChartTooltipState {
  const bounds = boundary?.getBoundingClientRect();
  const leftEdge = Math.max(8, bounds?.left ?? 0);
  const rightEdge = Math.min(window.innerWidth - 8, bounds?.right ?? window.innerWidth);
  const width = Math.min(250, Math.max(0, rightEdge - leftEdge - 16));
  const height = 56;
  const rightCandidate = placement === 'side' ? clientX + 12 : clientX + 14;
  const shouldFlipLeft = Boolean(boundary && placement !== 'above' && rightCandidate + width > rightEdge - 8);
  const candidateLeft = placement === 'above'
    ? clientX - width / 2
    : shouldFlipLeft
      ? clientX - width - (placement === 'side' ? 12 : 14)
      : rightCandidate;
  const left = Math.max(leftEdge + 8, Math.min(rightEdge - width - 8, candidateLeft));
  const top = placement === 'above'
    ? Math.max(8, clientY - height - 14)
    : Math.max(8, Math.min(window.innerHeight - height - 8, clientY + 12));
  return { content, left, top };
}

export function focusTooltip(content: ReactNode, target: Element, boundary?: Element | null): FloatingChartTooltipState {
  const rect = target.getBoundingClientRect();
  return pointerTooltip(content, rect.right, rect.top + rect.height / 2 - 12, 'side', boundary);
}

export function FloatingChartTooltip({ state }: { state: FloatingChartTooltipState | null }) {
  if (!state) return null;
  const style = {
    left: `${state.left}px`,
    top: `${state.top}px`,
    whiteSpace: typeof state.content === 'string' && state.content.includes('\n') ? 'pre-line' : 'normal',
  } as CSSProperties;
  return <div className="dashboard-floating-tooltip" role="tooltip" style={style}>{state.content}</div>;
}
