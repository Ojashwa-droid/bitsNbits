import { useRef, useState } from 'react';
import type { AccuracyDayPoint } from '../../types';
import { FloatingChartTooltip, focusTooltip, pointerTooltip, type FloatingChartTooltipState } from './FloatingChartTooltip';
import { useResponsiveChartLayout } from './useResponsiveChartLayout';
import { formatProgressPointLabel, getProgressTickIndexes } from './progressChartLabel';

export function AccuracyLineChart({
  series,
  periodLabel = '30 days',
  monthly = false,
}: {
  series: AccuracyDayPoint[];
  periodLabel?: string;
  monthly?: boolean;
}) {
  const [tooltip, setTooltip] = useState<FloatingChartTooltipState | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const plotRef = useRef<HTMLDivElement>(null);
  const { width: W, plotHeight } = useResponsiveChartLayout(plotRef);
  const padL = 48;
  const padR = 12;
  const padT = 12;
  const padB = 32;
  const H = plotHeight + padT + padB;
  const plotW = W - padL - padR;
  const plotH = plotHeight;
  const xStep = series.length > 0 ? plotW / series.length : plotW;
  const xAt = (index: number) => Number((padL + xStep * (index + 0.5)).toFixed(2));
  const yAt = (pct: number) => Number((padT + plotH - (pct / 100) * plotH).toFixed(1));
  const practicedPoints = series.flatMap((point, index) =>
    point.accuracy === null ? [] : [`${xAt(index)},${yAt(point.accuracy)}`],
  );
  const xTickIdxs = getProgressTickIndexes(series.length, xStep, monthly, series[0]?.shortLabel);
  const chartTitle = monthly ? 'Monthly accuracy' : 'Daily accuracy';

  const nearestIndex = (clientX: number) => {
    if (!svgRef.current || series.length === 0) return -1;
    const rect = svgRef.current.getBoundingClientRect();
    const svgX = ((clientX - rect.left) / rect.width) * W;
    return Math.max(0, Math.min(series.length - 1, Math.floor((svgX - padL) / xStep)));
  };
  const showAtPointer = (index: number, clientX: number, clientY: number, placement: 'pointer' | 'above' = 'pointer') => {
    if (index < 0) return;
    const point = series[index];
    setTooltip(pointerTooltip(formatProgressPointLabel(point.label, point.correct, point.count - point.correct), clientX, clientY, placement, plotRef.current?.closest('.page-main')));
  };

  return (
    <section className="dash-block dash-block-ruled" aria-label={`${chartTitle} over ${periodLabel}`}>
      <div className="dash-section-head">
        <h2 className="dash-section-title">{chartTitle}</h2>
        <span className="meta-mono is-sm">First attempts</span>
      </div>
      <div className="dashboard-chart-plot" ref={plotRef}>
        <svg
        ref={svgRef}
        className="chart-svg dashboard-chart-interactive"
        viewBox={`0 0 ${W} ${H}`}
        style={{ height: `${H}px` }}
        role="img"
        aria-label={`Line chart of ${chartTitle.toLowerCase()} over ${periodLabel}; unanswered dates have no plotted value`}
        onPointerMove={(event) => {
          if (event.pointerType === 'touch') return;
          showAtPointer(nearestIndex(event.clientX), event.clientX, event.clientY);
        }}
        onPointerUp={(event) => {
          if (event.pointerType === 'touch') showAtPointer(nearestIndex(event.clientX), event.clientX, event.clientY, 'above');
        }}
        onPointerLeave={(event) => {
          if (event.pointerType !== 'touch') setTooltip(null);
        }}
      >
        {[0, 25, 50, 75, 100].map((tick) => {
          const y = yAt(tick);
          return (
            <g key={tick}>
              <line className={tick === 0 ? 'chart-baseline' : 'chart-grid-line'} x1={padL} y1={y} x2={W - padR} y2={y} />
              <text className="chart-axis-text" x={padL - 8} y={y + 4} textAnchor="end">{tick}%</text>
            </g>
          );
        })}
        {practicedPoints.length > 1 && <path className="chart-line-path" d={`M ${practicedPoints.join(' L ')}`} />}
        {series.map((point, index) => point.accuracy === null ? null : (
          <circle key={`dot-${point.dateKey}`} className="chart-dot" cx={xAt(index)} cy={yAt(point.accuracy)} r={3.75} pointerEvents="none" />
        ))}
        {series.map((point, index) => {
          const label = formatProgressPointLabel(point.label, point.correct, point.count - point.correct);
          const cy = point.accuracy === null ? padT + plotH : yAt(point.accuracy);
          return (
            <circle
              key={point.dateKey}
              className="dashboard-chart-hit"
              cx={xAt(index)}
              cy={cy}
              r={8}
              tabIndex={0}
              role="img"
              aria-label={label}
              onFocus={(event) => setTooltip(focusTooltip(label, event.currentTarget, plotRef.current?.closest('.page-main')))}
              onBlur={() => setTooltip(null)}
            />
          );
        })}
        {xTickIdxs.map((index) => {
          const label = monthly
            ? series[index].shortLabel
            : index === series.length - 1 ? 'Today' : series[index].shortLabel;
          return <text key={index} className="chart-axis-text" x={xAt(index)} y={H - 8} textAnchor="middle">{label}</text>;
        })}
        </svg>
      </div>
      <div className="dashboard-chart-legend" aria-hidden="true" />
      <FloatingChartTooltip state={tooltip} />
    </section>
  );
}
