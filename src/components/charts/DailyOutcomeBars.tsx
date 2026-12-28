import { useId, useRef, useState } from 'react';
import type { DailyOutcomePoint } from '../../types';
import { FloatingChartTooltip, focusTooltip, pointerTooltip, type FloatingChartTooltipState } from './FloatingChartTooltip';
import { useResponsiveChartLayout } from './useResponsiveChartLayout';
import { formatProgressPointLabel, getProgressTickIndexes } from './progressChartLabel';

export function DailyOutcomeBars({
  series,
  periodLabel = '30 days',
  monthly = false,
}: {
  series: DailyOutcomePoint[];
  periodLabel?: string;
  monthly?: boolean;
}) {
  const [tooltip, setTooltip] = useState<FloatingChartTooltipState | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const plotRef = useRef<HTMLDivElement>(null);
  const { width, plotHeight } = useResponsiveChartLayout(plotRef);
  const patternId = `wrong-hatch-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const paddingLeft = 48;
  const paddingRight = 12;
  const paddingTop = 12;
  const paddingBottom = 32;
  const height = plotHeight + paddingTop + paddingBottom;
  const plotWidth = width - paddingLeft - paddingRight;
  const observedMax = Math.max(0, ...series.map((day) => day.correct + day.wrong));
  const rawTickStep = Math.max(1, observedMax / 4);
  const magnitude = 10 ** Math.floor(Math.log10(rawTickStep));
  const normalizedStep = rawTickStep / magnitude;
  const niceStep = normalizedStep <= 1 ? 1 : normalizedStep <= 2 ? 2 : normalizedStep <= 5 ? 5 : 10;
  const tickStep = niceStep * magnitude;
  const maxValue = Math.max(4, Math.ceil(Math.max(1, observedMax) / tickStep) * tickStep);
  const ticks = Array.from({ length: Math.floor(maxValue / tickStep) + 1 }, (_, index) => index * tickStep);
  const xStep = series.length > 0 ? plotWidth / series.length : plotWidth;
  const barWidth = Math.min(32, Math.max(4, xStep * 0.6));
  const yAt = (value: number) => paddingTop + plotHeight - (value / maxValue) * plotHeight;
  const tickIndexes = getProgressTickIndexes(series.length, xStep, monthly, series[0]?.shortLabel);
  const chartTitle = monthly ? 'Monthly answers' : 'Daily answers';

  const nearestIndex = (clientX: number) => {
    if (!svgRef.current || series.length === 0) return -1;
    const rect = svgRef.current.getBoundingClientRect();
    const svgX = ((clientX - rect.left) / rect.width) * width;
    return Math.max(0, Math.min(series.length - 1, Math.floor((svgX - paddingLeft) / xStep)));
  };
  const showAtPointer = (index: number, clientX: number, clientY: number, placement: 'pointer' | 'above' = 'pointer') => {
    if (index < 0) return;
    const point = series[index];
    setTooltip(pointerTooltip(formatProgressPointLabel(point.label, point.correct, point.wrong), clientX, clientY, placement, plotRef.current?.closest('.page-main')));
  };

  return (
    <section className="dash-block dash-block-ruled" aria-label={`${chartTitle} from first attempts over ${periodLabel}`}>
      <div className="dash-section-head">
        <h2 className="dash-section-title">{chartTitle}</h2>
        <span className="meta-mono is-sm">First attempts</span>
      </div>
      <div className="dashboard-chart-plot" ref={plotRef}>
        <svg
        ref={svgRef}
        className="chart-svg daily-outcome-svg dashboard-chart-interactive"
        viewBox={`0 0 ${width} ${height}`}
        style={{ height: `${height}px` }}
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
          const correctY = yAt(day.correct);
          const totalY = yAt(day.correct + day.wrong);
          const label = formatProgressPointLabel(day.label, day.correct, day.wrong);
          const startX = groupCenter - barWidth / 2;
          return (
            <g
              key={day.dateKey}
              className="daily-outcome-day"
              tabIndex={0}
              role="img"
              aria-label={label}
              onFocus={(event) => setTooltip(focusTooltip(label, event.currentTarget, plotRef.current?.closest('.page-main')))}
              onBlur={() => setTooltip(null)}
            >
              <rect className="daily-outcome-hit" x={paddingLeft + xStep * index} y={paddingTop} width={xStep} height={plotHeight} />
              <rect className="daily-outcome-correct" x={startX} y={correctY} width={barWidth} height={paddingTop + plotHeight - correctY} rx="1" />
              <rect className="daily-outcome-wrong" x={startX} y={totalY} width={barWidth} height={correctY - totalY} fill={`url(#${patternId})`} rx="1" />
            </g>
          );
        })}
        {tickIndexes.map((index) => {
          const x = paddingLeft + xStep * (index + 0.5);
          const label = monthly
            ? series[index].shortLabel
            : index === series.length - 1 ? 'Today' : series[index].shortLabel;
          return <text key={series[index].dateKey} className="chart-axis-text" x={x} y={height - 8} textAnchor="middle">{label}</text>;
        })}
        </svg>
      </div>
      <div className="dashboard-chart-legend" aria-label="Chart legend">
        <span><i className="daily-outcome-legend-correct" aria-hidden="true" />Correct</span>
        <span><i className="daily-outcome-legend-wrong" aria-hidden="true" />Wrong</span>
      </div>
      <FloatingChartTooltip state={tooltip} />
    </section>
  );
}
