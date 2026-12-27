import { useState, type CSSProperties } from 'react';
import type { ActivityCell, ActivityMonth } from '../../types';

function buildHeatmapLabel(cell: ActivityCell): string {
  if (cell.count === 0) return `${cell.label}: No practice`;
  const qWord = cell.count === 1 ? 'question' : 'questions';
  return `${cell.label}: ${cell.count} ${qWord}, ${cell.accuracy}% accuracy`;
}

export function ActivityGrid({
  cells,
  months,
}: {
  cells: ActivityCell[];
  months: ActivityMonth[];
}) {
  const [readout, setReadout] = useState('Hover, tap, or focus a day');

  return (
    <section className="dash-block" aria-label="Activity grid">
      <div className="dash-section-head">
        <h2 className="dash-section-title">Activity</h2>
        <span className="meta-mono is-sm">6 months · 3 months on phones</span>
      </div>
      <div className="heatmap-compact">
        <div className="heatmap-months" aria-hidden="true">
          {months.map((m, idx) => {
            const style = {
              '--month-col-desktop': String(m.colIndex + 1),
              '--month-col-mobile': String(Math.max(1, m.colIndex - 12)),
            } as CSSProperties;
            return (
              <span
                key={`${m.label}-${idx}`}
                className={`heatmap-month-label${m.inLast3Months ? '' : ' is-older-half'}`}
                style={style}
              >
                {m.label}
              </span>
            );
          })}
        </div>
        <div className="heatmap-grid" role="group" aria-label="Daily practice activity">
          {cells.map((cell) => {
            const olderCls = cell.inLast3Months ? '' : ' is-older-half';
            if (cell.isFuture) {
              return <span key={cell.dateKey} className={`heatmap-cell-spacer${olderCls}`} aria-hidden="true" />;
            }
            const label = buildHeatmapLabel(cell);
            return (
              <button
                key={cell.dateKey}
                type="button"
                className={`heatmap-cell-btn is-lv-${cell.level}${olderCls}`}
                aria-label={label}
                title={label}
                onMouseEnter={() => setReadout(label)}
                onFocus={() => setReadout(label)}
                onClick={() => setReadout(label)}
              />
            );
          })}
        </div>
      </div>
      <div className="heatmap-footer">
        <span className="dash-readout" aria-live="polite">
          {readout}
        </span>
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
    </section>
  );
}
