import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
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
  const [tooltip, setTooltip] = useState<FloatingChartTooltipState | null>(null);
  const calendarRef = useRef<HTMLDivElement>(null);
  const followCurrentMonthRef = useRef(true);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const touchMovedRef = useRef(false);
  const lastPointerTypeRef = useRef<string>('');
  const suppressHoverUntilRef = useRef(0);

  useEffect(() => {
    setReadout(todayCell ? buildHeatmapLabel(todayCell) : '');
  }, [cells, todayCell]);

  useLayoutEffect(() => {
    const calendar = calendarRef.current;
    if (!calendar) return;

    const recalculateCellSize = () => {
      const width = calendar.clientWidth;
      let nextSize = 12;
      const maxVisible = Math.min(months.length, width < 600 ? 3 : width < 1024 ? 6 : 12);

      for (let count = 1; count <= maxVisible; count++) {
        const visibleMonths = months.slice(-count);
        const weekCount = visibleMonths.reduce((total, month) => total + (month.weekCount ?? 5), 0);
        const innerGaps = visibleMonths.reduce((total, month) => total + Math.max(0, (month.weekCount ?? 5) - 1) * 3, 0);
        const monthGaps = Math.max(0, count - 1) * 12;
        const candidateSize = (width - innerGaps - monthGaps) / weekCount;
        if (candidateSize >= 12 && candidateSize <= 18) nextSize = candidateSize;
      }

      setCellSize((current) => Math.abs(current - nextSize) < 0.05 ? current : nextSize);
      if (followCurrentMonthRef.current) calendar.scrollLeft = calendar.scrollWidth;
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

  useLayoutEffect(() => {
    if (followCurrentMonthRef.current && calendarRef.current) {
      calendarRef.current.scrollLeft = calendarRef.current.scrollWidth;
    }
  }, [cellSize, months]);

  const showPointerTooltip = (label: string, clientX: number, clientY: number, placement: 'pointer' | 'above' = 'pointer') => {
    setTooltip(pointerTooltip(label, clientX, clientY, placement));
  };

  return (
    <section className="dash-block dashboard-activity-card" aria-label="Activity grid">
      <div className="dash-section-head">
        <h2 className="dash-section-title">Activity</h2>
        <span className="meta-mono is-sm">12 months</span>
      </div>
      <div
        className="heatmap-calendar"
        ref={calendarRef}
        style={{ '--heat-cell-size': `${cellSize}px` } as CSSProperties}
        role="group"
        tabIndex={0}
        aria-label="Daily practice activity for the last 12 months. Scroll horizontally to browse older months."
        onScroll={(event) => {
          setTooltip(null);
          suppressHoverUntilRef.current = performance.now() + 180;
          const element = event.currentTarget;
          followCurrentMonthRef.current = element.scrollLeft >= element.scrollWidth - element.clientWidth - 2;
        }}
        onPointerDown={(event) => {
          lastPointerTypeRef.current = event.pointerType;
          if (event.pointerType === 'touch') {
            touchStartRef.current = { x: event.clientX, y: event.clientY };
            touchMovedRef.current = false;
          }
        }}
        onPointerMove={(event) => {
          const start = touchStartRef.current;
          if (event.pointerType === 'touch' && start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 8) {
            touchMovedRef.current = true;
            setTooltip(null);
          }
        }}
        onPointerCancel={() => { touchStartRef.current = null; touchMovedRef.current = false; }}
        onPointerUp={() => { touchStartRef.current = null; }}
      >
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
                        if (event.pointerType !== 'touch' && performance.now() >= suppressHoverUntilRef.current) {
                          showPointerTooltip(label, event.clientX, event.clientY);
                        }
                      }}
                      onPointerUp={(event) => {
                        if (event.pointerType === 'touch' && !touchMovedRef.current) {
                          showPointerTooltip(label, event.clientX, event.clientY, 'above');
                        }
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
                        if (lastPointerTypeRef.current === 'touch' && !touchMovedRef.current) {
                          showPointerTooltip(label, event.clientX, event.clientY, 'above');
                        }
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
