import { useState } from 'react';
import { PageTransitionLink as Link } from '../PageTransition';
import type { TodayGoalData, TodaySquare } from '../../types';

function formatSquareLabel(sq: TodaySquare): string {
  if (sq.status === 'correct') {
    return `Question ${sq.index}: Correct${sq.topic ? ` (${sq.topic})` : ''}`;
  }
  if (sq.status === 'wrong') {
    return `Question ${sq.index}: Wrong${sq.topic ? ` (${sq.topic})` : ''}`;
  }
  return `Question ${sq.index}: Remaining`;
}

export function TodaySquares({
  todayGoal,
  currentStreak,
  accuracyThisWeek,
  compact = false,
}: {
  todayGoal: TodayGoalData;
  currentStreak: number;
  accuracyThisWeek: number | null;
  compact?: boolean;
}) {
  const [readout, setReadout] = useState('');
  const streakLabel = currentStreak === 1 ? '1-day streak' : `${currentStreak}-day streak`;
  const accText = accuracyThisWeek === null
    ? (compact ? 'No weekly accuracy yet' : '—')
    : compact ? `${accuracyThisWeek}% weekly accuracy` : `${accuracyThisWeek}% this week`;

  return (
    <section className={`dash-hero${compact ? ' dashboard-goal-compact' : ''}`} aria-label="Today’s practice goal">
      <div className="dash-hero-top">
        <div className="dash-hero-left">
          {!compact && <span className="kicker is-tight">Today · Daily goal</span>}
          <h1 className="dash-today-title">
            Today <span className="dash-today-num">{todayGoal.answered}</span>
            <span className="dash-today-denom"> / {todayGoal.target}</span>
          </h1>
          <div className="today-meta">
            <span><strong>{streakLabel}</strong></span>
            <span className="dash-sep" aria-hidden="true">
              ·
            </span>
            <span>{accText}</span>
            {!compact && todayGoal.answered > 0 && (
              <>
                <span className="dash-sep" aria-hidden="true">
                  ·
                </span>
                <span>
                  {todayGoal.correct} correct, {todayGoal.wrong} wrong today
                </span>
              </>
            )}
          </div>
        </div>
        <div className="dash-hero-action">
          <Link className="btn btn-violet" to="/quiz">
            {compact ? 'Start practising' : 'Start practising →'}
          </Link>
        </div>
      </div>

      {compact && todayGoal.answered === 0 && (
        <p className="dashboard-goal-prompt">Answer your first question</p>
      )}

      <div className="today-squares-row">
        <div
          className="today-squares-grid"
          role="group"
          aria-label={compact ? 'Today’s 20 answer squares' : 'Today’s 20-question progress'}
        >
          {todayGoal.squares.map((sq) => {
            const label = formatSquareLabel(sq);
            const cls =
              sq.status === 'correct'
                ? 'today-sq is-correct'
                : sq.status === 'wrong'
                  ? 'today-sq is-wrong'
                  : 'today-sq';
            return (
              <button
                key={sq.index}
                type="button"
                className={cls}
                aria-label={label}
                title={label}
                onMouseEnter={() => setReadout(label)}
                onFocus={() => setReadout(label)}
                onClick={() => setReadout(label)}
                onMouseLeave={() => setReadout('')}
                onBlur={() => setReadout('')}
              />
            );
          })}
        </div>
        {todayGoal.answered > todayGoal.target && (
          <span className="today-note">Goal met · showing latest {todayGoal.target}</span>
        )}
      </div>

      <div className="today-hero-foot">
        {!compact && (
          <div className="recall-legend today-legend" aria-label="Square legend">
            <span className="recall-legend-item">
              <span className="recall-swatch is-correct" aria-hidden="true" />
              Solid = Correct
            </span>
            <span className="recall-legend-item">
              <span className="recall-swatch is-wrong" aria-hidden="true" />
              Hatched = Wrong
            </span>
            <span className="recall-legend-item">
              <span className="recall-swatch" aria-hidden="true" />
              Outlined = Remaining
            </span>
          </div>
        )}
        <span className="dash-readout" aria-live="polite">
          {readout}
        </span>
      </div>
    </section>
  );
}
