import type { CSSProperties, ReactNode } from 'react';

export interface FloatingChartTooltipState {
  content: ReactNode;
  left: number;
  top: number;
}

export function pointerTooltip(content: ReactNode, clientX: number, clientY: number, placement: 'pointer' | 'above' | 'side'): FloatingChartTooltipState {
  const width = Math.min(250, window.innerWidth - 16);
  const height = 72;
  const left = placement === 'above'
    ? Math.max(8, Math.min(window.innerWidth - width - 8, clientX - width / 2))
    : placement === 'side'
      ? Math.max(8, Math.min(window.innerWidth - width - 8, clientX + 12))
      : Math.max(8, Math.min(window.innerWidth - width - 8, clientX + 14));
  const top = placement === 'above'
    ? Math.max(8, clientY - height - 14)
    : Math.max(8, Math.min(window.innerHeight - height - 8, clientY + 12));
  return { content, left, top };
}

export function focusTooltip(content: ReactNode, target: Element): FloatingChartTooltipState {
  const rect = target.getBoundingClientRect();
  return pointerTooltip(content, rect.right, rect.top + rect.height / 2 - 12, 'side');
}

export function FloatingChartTooltip({ state }: { state: FloatingChartTooltipState | null }) {
  if (!state) return null;
  const style = { left: `${state.left}px`, top: `${state.top}px` } as CSSProperties;
  return <div className="dashboard-floating-tooltip" role="tooltip" style={style}>{state.content}</div>;
}
