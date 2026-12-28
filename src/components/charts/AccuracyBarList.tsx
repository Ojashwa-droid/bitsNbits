import type { CSSProperties, ReactNode } from 'react';
import { PageTransitionLink as Link } from '../PageTransition';

export interface AccuracyBarItem {
  key: string;
  label: string;
  accuracy: number | null;
  subText: ReactNode;
  to?: string;
}

function barToneClass(accuracy: number | null): string {
  if (accuracy === null) return '';
  if (accuracy < 60) return ' is-weak';
  if (accuracy < 80) return ' is-mid';
  return '';
}

export function AccuracyBarList({ items }: { items: AccuracyBarItem[] }) {
  return (
    <div className="dash-bar-list">
      {items.map((item) => {
        const hasData = item.accuracy !== null;
        const pctText = hasData ? `${item.accuracy}%` : 'N/A';
        const style = {
          '--progress': hasData ? ((item.accuracy ?? 0) / 100).toFixed(3) : '0',
        } as CSSProperties;

        const inner = (
          <>
            <div className="dash-bar-meta">
              <span className="dash-bar-name">{item.label}</span>
              <span className={`dash-bar-val${hasData && (item.accuracy ?? 0) < 60 ? ' is-weak' : ''}`}>
                {pctText}
              </span>
            </div>
            <div className="dash-bar-track" aria-hidden="true">
              <div className={`bar-fill${barToneClass(item.accuracy)}`} style={style} />
            </div>
            <div className="dash-bar-sub">{item.subText}</div>
          </>
        );

        if (item.to) {
          return (
            <Link key={item.key} className="dash-weak-row" to={item.to}>
              {inner}
            </Link>
          );
        }

        return (
          <div key={item.key} className="dash-bar-row">
            {inner}
          </div>
        );
      })}
    </div>
  );
}
