import { useMemo, useState, type CSSProperties } from 'react';
import type { AccuracyDayPoint, DailyOutcomePoint, SubjectBarItem } from '../../types';
import { AccuracyLineChart } from './AccuracyLineChart';
import { DailyOutcomeBars } from './DailyOutcomeBars';
import { DashboardSubjectPicker } from './DashboardSubjectPicker';

type Range = 7 | 30 | 365;

export function DashboardProgressTrends({
  overall,
  bySubject,
  monthly,
  monthlyBySubject,
  subjects,
}: {
  overall: DailyOutcomePoint[];
  bySubject: Record<string, DailyOutcomePoint[]>;
  monthly: DailyOutcomePoint[];
  monthlyBySubject: Record<string, DailyOutcomePoint[]>;
  subjects: SubjectBarItem[];
}) {
  const [subject, setSubject] = useState('ALL');
  const [range, setRange] = useState<Range>(30);
  const selectedDailySeries = subject === 'ALL' ? overall : bySubject[subject] ?? [];
  const selectedMonthlySeries = subject === 'ALL' ? monthly : monthlyBySubject[subject] ?? [];
  const series = range === 365 ? selectedMonthlySeries : selectedDailySeries.slice(-range);
  const periodLabel = range === 365 ? '12 months' : `${range} days`;
  const accuracySeries = useMemo<AccuracyDayPoint[]>(
    () => series.map((point) => {
      const count = point.correct + point.wrong;
      return {
        ...point,
        count,
        accuracy: count > 0 ? Math.round((point.correct / count) * 100) : null,
      };
    }),
    [series],
  );

  return (
    <section className="dashboard-section dashboard-trends" aria-labelledby="dashboard-trends-title">
      <div className="dashboard-section-heading dashboard-trends-heading">
        <h2 className="dashboard-section-title" id="dashboard-trends-title">Progress over time</h2>
        <div className="dashboard-trend-filters">
          <DashboardSubjectPicker value={subject} subjects={subjects} onChange={setSubject} />
          <div className="dashboard-range-switch" role="group" aria-label="Progress date range" style={{ '--range-index': range === 7 ? 0 : range === 30 ? 1 : 2 } as CSSProperties}>
            <span className="dashboard-range-indicator" aria-hidden="true" />
            {([{ value: 7, label: '7D' }, { value: 30, label: '30D' }, { value: 365, label: '1Y' }] as const).map((option) => (
              <button
                key={option.value}
                type="button"
                aria-label={option.value === 365 ? '1 year' : `${option.value} days`}
                aria-pressed={range === option.value}
                className={range === option.value ? 'is-active' : ''}
                onClick={() => setRange(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="dashboard-trend-graphs">
        <AccuracyLineChart
          series={accuracySeries}
          emptyMessage="Your progress appears after your first answer."
          periodLabel={periodLabel}
        />
        <DailyOutcomeBars
          series={series}
          emptyMessage="Your progress appears after your first answer."
          periodLabel={periodLabel}
          monthly={range === 365}
        />
      </div>
    </section>
  );
}
