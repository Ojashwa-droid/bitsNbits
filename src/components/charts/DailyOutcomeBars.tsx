import { useId, useRef, useState } from 'react';
import type { DailyOutcomePoint } from '../../types';
import { FloatingChartTooltip, focusTooltip, pointerTooltip, type FloatingChartTooltipState } from './FloatingChartTooltip';

function pointLabel(point: DailyOutcomePoint): string {
  const total = point.correct + point.wrong;
  const accuracy = total > 0 ? `${Math.round((point.correct / total) * 100)}% accuracy` : 'no accuracy yet';
  return `${point.label}: ${point.correct} correct, ${point.wrong} wrong, ${accuracy}`;
}

export function DailyOutcomeBars({
  series,
  emptyMessage = 'No answers yet.',
  periodLabel = '30 days',
  monthly = false,
}: {
  series: DailyOutcomePoint[];
  emptyMessage?: string;
  periodLabel?: string;
  monthly?: boolean;
}) {
  const [tooltip, setTooltip] = useState<FloatingChartTooltipState | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const patternId = `wrong-hatch-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const width = 720;
  const height = 220;
  const paddingLeft = 34;
  const paddingRight = 10;
  const paddingTop = 12;
  const paddingBottom = 34;
  const plotHeight = height - paddingTop - paddingBottom;
  const plotWidth = width - paddingLeft - paddingRight;
  const maxValue = Math.max(1, ...series.map((day) => Math.max(day.correct, day.wrong)));
  const tickStep = Math.max(1, Math.ceil(maxValue / 3));
  const ticks = Array.from({ length: Math.ceil(maxValue / tickStep) + 1 }, (_, index) => index * tickStep);
  const xStep = series.length > 0 ? plotWidth / series.length : plotWidth;
  const barWidth = Math.min(monthly ? 18 : 9, Math.max(4, xStep * 0.38));
  const barGap = Math.min(monthly ? 6 : 4, Math.max(2, xStep * 0.12));
  const yAt = (value: number) => paddingTop + plotHeight - (value / maxValue) * plotHeight;
  const tickIndexes = series.length >= 3
    ? [0, Math.floor((series.length - 1) / 2), series.length - 1]
    : series.map((_, index) => index);

  const nearestIndex = (clientX: number) => {
    if (!svgRef.current || series.length === 0) return -1;
    const rect = svgRef.current.getBoundingClientRect();
    const svgX = ((clientX - rect.left) / rect.width) * width;
    return Math.max(0, Math.min(series.length - 1, Math.floor((svgX - paddingLeft) / xStep)));
  };
  const showAtPointer = (index: number, clientX: number, clientY: number, placement: 'pointer' | 'above' = 'pointer') => {
    if (index < 0) return;
    setTooltip(pointerTooltip(pointLabel(series[index]), clientX, clientY, placement));
  };

  return (
    <section className="dash-block dash-block-ruled" aria-label={`Daily first-answer results over ${periodLabel}`}>
      <div className="dash-section-head">
        <h2 className="dash-section-title">Daily answers</h2>
        <span className="meta-mono is-sm">First attempts</span>
      </div>
      <svg
        ref={svgRef}
        className="chart-svg daily-outcome-svg dashboard-chart-interactive"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`Grouped bars showing correct and wrong first answers for ${periodLabel}`}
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
        <defs>
          <pattern id={patternId} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="5" height="5" className="daily-outcome-wrong-pattern-bg" />
            <line x1="0" y1="0" x2="0" y2="5" className="daily-outcome-wrong-pattern-line" />
          </pattern>
        </defs>
        {ticks.map((tick) => {
          const y = yAt(tick);
          return (
            <g key={tick}>
              <line className={tick === 0 ? 'chart-baseline' : 'chart-grid-line'} x1={paddingLeft} y1={y} x2={width - paddingRight} y2={y} />
              <text className="chart-axis-text" x={paddingLeft - 7} y={y + 4} textAnchor="end">{tick}</text>
            </g>
          );
        })}
        {series.map((day, index) => {
          const groupCenter = paddingLeft + xStep * (index + 0.5);
          const startX = groupCenter - barWidth - barGap / 2;
          const correctY = yAt(day.correct);
          const wrongY = yAt(day.wrong);
          const label = pointLabel(day);
          return (
            <g
              key={day.dateKey}
              className="daily-outcome-day"
              tabIndex={0}
              role="img"
              aria-label={label}
              onFocus={(event) => setTooltip(focusTooltip(label, event.currentTarget))}
              onBlur={() => setTooltip(null)}
            >
              <rect className="daily-outcome-hit" x={paddingLeft + xStep * index} y={paddingTop} width={xStep} height={plotHeight} />
              <rect className="daily-outcome-correct" x={startX} y={correctY} width={barWidth} height={paddingTop + plotHeight - correctY} rx="1" />
              <rect className="daily-outcome-wrong" x={startX + barWidth + barGap} y={wrongY} width={barWidth} height={paddingTop + plotHeight - wrongY} fill={`url(#${patternId})`} rx="1" />
            </g>
          );
        })}
        {tickIndexes.map((index, position) => {
          const x = paddingLeft + xStep * (index + 0.5);
          const anchor = position === 0 ? 'start' : position === tickIndexes.length - 1 ? 'end' : 'middle';
          return <text key={series[index].dateKey} className="chart-axis-text" x={x} y={height - 8} textAnchor={anchor}>{series[index].shortLabel}</text>;
        })}
      </svg>
      {!series.some((day) => day.correct + day.wrong > 0) && <p className="dashboard-chart-empty">{emptyMessage}</p>}
      <div className="daily-outcome-legend" aria-label="Chart legend">
        <span><i className="daily-outcome-legend-correct" aria-hidden="true" />Correct first answers</span>
        <span><i className="daily-outcome-legend-wrong" aria-hidden="true" />Wrong first answers</span>
      </div>
      <FloatingChartTooltip state={tooltip} />
    </section>
  );
}
