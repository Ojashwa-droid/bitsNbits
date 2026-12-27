import { useState } from 'react';
import type { AccuracyDayPoint } from '../../types';

export function AccuracyLineChart({ series }: { series: AccuracyDayPoint[] }) {
  const [readout, setReadout] = useState('Hover or focus a point for daily accuracy');

  const W = 560;
  const H = 196;
  const padL = 40;
  const padR = 12;
  const padT = 14;
  const padB = 30;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const n = series.length;
  const xStep = n > 1 ? plotW / (n - 1) : 0;

  const xAt = (i: number) => Number((padL + i * xStep).toFixed(1));
  const yAt = (pct: number) => Number((padT + plotH - (pct / 100) * plotH).toFixed(1));

  /* Break path segments whenever a day has no practice (accuracy === null) */
  const segments: string[][] = [];
  let currentSeg: string[] = [];
  for (let i = 0; i < n; i++) {
    const pt = series[i];
    if (pt.accuracy !== null) {
      currentSeg.push(`${xAt(i)},${yAt(pt.accuracy)}`);
    } else if (currentSeg.length > 0) {
      if (currentSeg.length >= 2) segments.push(currentSeg);
      currentSeg = [];
    }
  }
  if (currentSeg.length >= 2) segments.push(currentSeg);

  const xTickIdxs = n >= 3 ? [0, Math.floor((n - 1) / 2), n - 1] : n > 0 ? [0] : [];

  return (
    <section className="dash-block dash-block-ruled" aria-label="Daily accuracy over 30 days">
      <div className="dash-section-head">
        <h2 className="dash-section-title">Daily accuracy</h2>
        <span className="meta-mono is-sm">30 days · gaps = missed</span>
      </div>
      <svg
        className="chart-svg"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label="Line chart of daily accuracy over the last 30 days with gaps on missed days"
      >
        {[0, 50, 100].map((tick) => {
          const y = yAt(tick);
          return (
            <g key={tick}>
              <line className={tick === 0 ? 'chart-baseline' : 'chart-grid-line'} x1={padL} y1={y} x2={W - padR} y2={y} />
              <text className="chart-axis-text" x={padL - 8} y={y + 4} textAnchor="end">
                {tick}%
              </text>
            </g>
          );
        })}

        {segments.map((pts, idx) => (
          <path key={idx} className="chart-line-path" d={`M ${pts.join(' L ')}`} />
        ))}

        {series.map((pt, idx) => {
          if (pt.accuracy === null) return null;
          const tip = `${pt.label}: ${pt.accuracy}% (${pt.correct}/${pt.count})`;
          return (
            <circle
              key={pt.dateKey}
              className="chart-dot"
              cx={xAt(idx)}
              cy={yAt(pt.accuracy)}
              r={3.75}
              tabIndex={0}
              role="img"
              aria-label={tip}
              onMouseEnter={() => setReadout(tip)}
              onFocus={() => setReadout(tip)}
              onClick={() => setReadout(tip)}
            >
              <title>{tip}</title>
            </circle>
          );
        })}

        {xTickIdxs.map((ti, pos) => {
          const anchor = pos === 0 ? 'start' : pos === xTickIdxs.length - 1 ? 'end' : 'middle';
          const lbl = ti === n - 1 ? 'Today' : series[ti].shortLabel;
          return (
            <text key={ti} className="chart-axis-text" x={xAt(ti)} y={H - 8} textAnchor={anchor}>
              {lbl}
            </text>
          );
        })}
      </svg>
      <span className="dash-readout" aria-live="polite">
        {readout}
      </span>
    </section>
  );
}
