import { useRef, useState } from 'react';
import type { AccuracyDayPoint } from '../../types';
import { FloatingChartTooltip, focusTooltip, pointerTooltip, type FloatingChartTooltipState } from './FloatingChartTooltip';

function pointLabel(point: AccuracyDayPoint): string {
  const wrong = point.count - point.correct;
  return `${point.label}: ${point.correct} correct, ${wrong} wrong, ${point.accuracy === null ? 'no accuracy yet' : `${point.accuracy}% accuracy`}`;
}

export function AccuracyLineChart({
  series,
  emptyMessage = 'No answers yet.',
  periodLabel = '30 days',
}: {
  series: AccuracyDayPoint[];
  emptyMessage?: string;
  periodLabel?: string;
}) {
  const [tooltip, setTooltip] = useState<FloatingChartTooltipState | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const W = 560;
  const H = 196;
  const padL = 40;
  const padR = 12;
  const padT = 14;
  const padB = 30;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const xStep = series.length > 1 ? plotW / (series.length - 1) : 0;
  const xAt = (index: number) => Number((padL + index * xStep).toFixed(1));
  const yAt = (pct: number) => Number((padT + plotH - (pct / 100) * plotH).toFixed(1));
  const practicedPoints = series.flatMap((point, index) =>
    point.accuracy === null ? [] : [`${xAt(index)},${yAt(point.accuracy)}`],
  );
  const hasAnswers = practicedPoints.length > 0;
  const xTickIdxs = series.length >= 3
    ? [0, Math.floor((series.length - 1) / 2), series.length - 1]
    : series.length > 0 ? [0] : [];

  const nearestIndex = (clientX: number) => {
    if (!svgRef.current || series.length === 0) return -1;
    const rect = svgRef.current.getBoundingClientRect();
    const svgX = ((clientX - rect.left) / rect.width) * W;
    return series.length === 1
      ? 0
      : Math.max(0, Math.min(series.length - 1, Math.round((svgX - padL) / xStep)));
  };
  const showAtPointer = (index: number, clientX: number, clientY: number, placement: 'pointer' | 'above' = 'pointer') => {
    if (index < 0) return;
    setTooltip(pointerTooltip(pointLabel(series[index]), clientX, clientY, placement));
  };

  return (
    <section className="dash-block dash-block-ruled" aria-label={`Daily accuracy over ${periodLabel}`}>
      <div className="dash-section-head">
        <h2 className="dash-section-title">Daily accuracy</h2>
      </div>
      <svg
        ref={svgRef}
        className="chart-svg dashboard-chart-interactive"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Line chart of daily accuracy over ${periodLabel}; unanswered dates have no plotted value`}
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
        {[0, 50, 100].map((tick) => {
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
          const label = pointLabel(point);
          const cy = point.accuracy === null ? H - padB / 2 : yAt(point.accuracy);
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
              onFocus={(event) => setTooltip(focusTooltip(label, event.currentTarget))}
              onBlur={() => setTooltip(null)}
            />
          );
        })}
        {xTickIdxs.map((index, position) => {
          const anchor = position === 0 ? 'start' : position === xTickIdxs.length - 1 ? 'end' : 'middle';
          const label = index === series.length - 1 && periodLabel !== '12 months' ? 'Today' : series[index].shortLabel;
          return <text key={index} className="chart-axis-text" x={xAt(index)} y={H - 8} textAnchor={anchor}>{label}</text>;
        })}
      </svg>
      {!hasAnswers && <p className="dashboard-chart-empty">{emptyMessage}</p>}
      <FloatingChartTooltip state={tooltip} />
    </section>
  );
}
