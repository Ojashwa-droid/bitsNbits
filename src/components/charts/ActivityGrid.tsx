import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { ActivityCell, ActivityMonth } from '../../types';
import { FloatingChartTooltip, focusTooltip, pointerTooltip, type FloatingChartTooltipState } from './FloatingChartTooltip';

function localDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function buildHeatmapLabel(cell: ActivityCell): string {
  const answerWord = cell.count === 1 ? 'answer' : 'answers';
  return `${cell.label}: ${cell.count} ${answerWord}`;
}

export function ActivityGrid({
  cells,
  months,
}: {
  cells: ActivityCell[];
  months: ActivityMonth[];
}) {
  const todayKey = localDateKey(new Date());
  const todayCell = cells.find((cell) => cell.dateKey === todayKey);
  const [readout, setReadout] = useState(todayCell ? buildHeatmapLabel(todayCell) : '');
  const [cellSize, setCellSize] = useState(12);
  const [compactLayout, setCompactLayout] = useState(() => window.innerWidth < 768);
  const [tooltip, setTooltip] = useState<FloatingChartTooltipState | null>(null);
  const calendarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setReadout(todayCell ? buildHeatmapLabel(todayCell) : '');
  }, [cells, todayCell]);

  useEffect(() => {
    const calendar = calendarRef.current;
    if (!calendar) return;

    const recalculateCellSize = () => {
      const allWeeks = months.reduce((total, month) => total + (month.weekCount ?? 5), 0);
      const requiredFullWidth = allWeeks * 10 + Math.max(0, allWeeks - months.length) * 3 + Math.max(0, months.length - 1) * 12;
      const useCompactLayout = window.innerWidth < 768 || calendar.clientWidth < requiredFullWidth;
      setCompactLayout(useCompactLayout);
      const visibleMonths = useCompactLayout ? months.filter((month) => month.inLast3Months) : months;
      const weekCount = visibleMonths.reduce((total, month) => total + (month.weekCount ?? 5), 0);
      const monthCount = visibleMonths.length;
      const innerGaps = Math.max(0, weekCount - monthCount) * 3;
      const monthGaps = Math.max(0, monthCount - 1) * 12;
      const available = calendar.clientWidth - innerGaps - monthGaps;
      const nextSize = weekCount > 0 ? Math.max(10, Math.min(18, available / weekCount)) : 12;
      setCellSize((current) => Math.abs(current - nextSize) < 0.05 ? current : nextSize);
    };

    recalculateCellSize();
    const observer = new ResizeObserver(recalculateCellSize);
    observer.observe(calendar);
    window.addEventListener('resize', recalculateCellSize);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', recalculateCellSize);
    };
  }, [months]);

  const showPointerTooltip = (label: string, clientX: number, clientY: number, placement: 'pointer' | 'above' = 'pointer') => {
    setTooltip(pointerTooltip(label, clientX, clientY, placement));
  };

  return (
    <section className="dash-block dashboard-activity-card" aria-label="Activity grid">
      <div className="dash-section-head">
        <h2 className="dash-section-title">Activity</h2>
        <span className="meta-mono is-sm">12 months</span>
      </div>
      <div className={`heatmap-calendar${compactLayout ? ' is-compact' : ''}`} ref={calendarRef} style={{ '--heat-cell-size': `${cellSize}px` } as CSSProperties} role="group" aria-label={compactLayout ? 'Daily practice activity for the last 3 months' : 'Daily practice activity for the last 12 months'}>
        <div className="heatmap-months">
          {months.map((month) => {
            const monthKey = month.dateKey?.slice(0, 7);
            const monthCells = cells.filter((cell) => cell.dateKey.slice(0, 7) === monthKey);
            const weekCount = month.weekCount ?? 5;
            const [year, monthNumber] = (month.dateKey ?? '').split('-').map(Number);
            const firstWeekday = monthNumber ? new Date(year, monthNumber - 1, 1).getDay() : 0;
            return (
              <div
                key={month.dateKey ?? `${month.colIndex}-${month.label}`}
                className={`heatmap-month-section${month.inLast3Months ? '' : ' is-older-half'}`}
                style={{ '--month-weeks': weekCount } as CSSProperties}
                role="group"
                aria-label={month.label}
              >
                <span className="heatmap-month-label" aria-hidden="true">{month.label}</span>
                <div className="heatmap-month-grid">
                {monthCells.map((cell) => {
                  const dayOfMonth = Number(cell.dateKey.slice(8, 10));
                  const weekColumn = Math.floor((firstWeekday + dayOfMonth - 1) / 7) + 1;
                  const label = buildHeatmapLabel(cell);
                  return (
                    <button
                      key={cell.dateKey}
                      type="button"
                      className={`heatmap-cell-btn is-lv-${cell.level}`}
                      style={{ gridColumn: weekColumn, gridRow: cell.row + 1 }}
                      aria-label={label}
                      onMouseEnter={() => setReadout(label)}
                      onPointerMove={(event) => {
                        if (event.pointerType !== 'touch') showPointerTooltip(label, event.clientX, event.clientY);
                      }}
                      onPointerUp={(event) => {
                        if (event.pointerType === 'touch') showPointerTooltip(label, event.clientX, event.clientY, 'above');
                      }}
                      onPointerLeave={(event) => {
                        if (event.pointerType !== 'touch') setTooltip(null);
                        setReadout(todayCell ? buildHeatmapLabel(todayCell) : '');
                      }}
                      onFocus={(event) => {
                        setReadout(label);
                        setTooltip(focusTooltip(label, event.currentTarget));
                      }}
                      onBlur={() => {
                        setReadout(todayCell ? buildHeatmapLabel(todayCell) : '');
                        setTooltip(null);
                      }}
                      onClick={(event) => {
                        setReadout(label);
                        if (event.detail > 0 && 'ontouchstart' in window) showPointerTooltip(label, event.clientX, event.clientY, 'above');
                      }}
                    />
                  );
                })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="heatmap-footer">
        <span className="dash-readout" aria-live="polite">{readout}</span>
        <div className="heatmap-legend" aria-label="Intensity legend">
          <span>Less</span>
          <span className="heatmap-swatch" aria-hidden="true" />
          <span className="heatmap-swatch is-lv-1" aria-hidden="true" />
          <span className="heatmap-swatch is-lv-2" aria-hidden="true" />
          <span className="heatmap-swatch is-lv-3" aria-hidden="true" />
          <span className="heatmap-swatch is-lv-4" aria-hidden="true" />
          <span>More</span>
        </div>
      </div>
      <FloatingChartTooltip state={tooltip} />
    </section>
  );
}
