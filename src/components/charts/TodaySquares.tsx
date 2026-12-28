import { useState } from 'react';
import { PageTransitionLink as Link } from '../PageTransition';
import type { TodayGoalData, TodaySquare } from '../../types';
import { FloatingChartTooltip, focusTooltip, pointerTooltip, type FloatingChartTooltipState } from './FloatingChartTooltip';

function formatSquareLabel(sq: TodaySquare): string {
  const status = sq.status === 'correct' ? 'Correct' : sq.status === 'wrong' ? 'Wrong' : 'Remaining';
  return `Question ${sq.index} · ${status}`;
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
  const [tooltip, setTooltip] = useState<FloatingChartTooltipState | null>(null);
  const displayedAnswered = Math.min(todayGoal.answered, todayGoal.target);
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
            Today {displayedAnswered} / {todayGoal.target}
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
          <Link className={`btn ${compact ? 'btn-primary dashboard-goal-cta' : 'btn-violet'}`} to="/quiz">
            {compact && <span className="hero-cta-shine" aria-hidden="true" />}
            <span className={compact ? 'hero-cta-content' : undefined}>
              {compact ? 'Start practising' : 'Start practising →'}
            </span>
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
                onPointerMove={(event) => {
                  if (event.pointerType !== 'touch') {
                    const next = pointerTooltip(label, event.clientX, event.clientY, 'pointer');
                    const content = document.getElementById('main-content')?.getBoundingClientRect();
                    if (content) {
                      const maxWidth = Math.min(250, Math.max(0, content.width - 16));
                      next.left = Math.max(content.left + 8, Math.min(content.right - maxWidth - 8, next.left));
                    }
                    setTooltip(next);
                  }
                }}
                onPointerUp={(event) => {
                  if (event.pointerType === 'touch') {
                    const next = pointerTooltip(label, event.clientX, event.clientY, 'above');
                    const content = document.getElementById('main-content')?.getBoundingClientRect();
                    if (content) {
                      const maxWidth = Math.min(250, Math.max(0, content.width - 16));
                      next.left = Math.max(content.left + 8, Math.min(content.right - maxWidth - 8, next.left));
                    }
                    setTooltip(next);
                  }
                }}
                onFocus={(event) => {
                  if (event.currentTarget.matches(':focus-visible')) {
                    const next = focusTooltip(label, event.currentTarget);
                    const content = document.getElementById('main-content')?.getBoundingClientRect();
                    if (content) {
                      const maxWidth = Math.min(250, Math.max(0, content.width - 16));
                      next.left = Math.max(content.left + 8, Math.min(content.right - maxWidth - 8, next.left));
                    }
                    setTooltip(next);
                  }
                }}
                onPointerLeave={() => setTooltip(null)}
                onBlur={() => setTooltip(null)}
              />
            );
          })}
        </div>
        {todayGoal.answered >= todayGoal.target && (
          <span className="today-note">Daily goal met</span>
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
      </div>
      <FloatingChartTooltip state={tooltip} />
    </section>
  );
}
