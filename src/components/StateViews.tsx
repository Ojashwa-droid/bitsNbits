import { Link } from 'react-router-dom';

export function LoadingState({ label = 'Loading study data…', rows = 4 }: { label?: string; rows?: number }) {
  return (
    <div className="panel" role="status" aria-live="polite" aria-busy="true">
      <span className="kicker">{label}</span>
      {Array.from({ length: rows }, (_, i) => (
        <div className="stack-sm skeleton-pulse loading-row" key={i}>
          <div className="skeleton-line is-short" />
          <div className="skeleton-line is-mid" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  copy,
  to,
  ctaLabel = 'Continue',
  secondaryTo,
  secondaryLabel,
}: {
  title: string;
  copy: string;
  to?: string;
  ctaLabel?: string;
  secondaryTo?: string;
  secondaryLabel?: string;
}) {
  return (
    <div className="state-box" role="region" aria-label={title}>
      <span className="kicker">Empty</span>
      <h2 className="state-title">{title}</h2>
      <p className="state-copy">{copy}</p>
      {(to || secondaryTo) && (
        <div className="btn-row btn-row-stack-mobile">
          {to && (
            <Link className="btn btn-primary" to={to}>
              {ctaLabel}
            </Link>
          )}
          {secondaryTo && secondaryLabel && (
            <Link className="btn" to={secondaryTo}>
              {secondaryLabel}
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

export function ErrorState({
  title = 'Unable to load this screen',
  copy = 'Something went wrong while reading local study data.',
  retryLabel = 'Retry',
  onRetry,
}: {
  title?: string;
  copy?: string;
  retryLabel?: string;
  onRetry: () => void;
}) {
  return (
    <div className="state-box is-error" role="alert">
      <span className="kicker">Error</span>
      <h2 className="state-title">{title}</h2>
      <p className="state-copy">{copy}</p>
      <div className="btn-row btn-row-stack-mobile">
        <button type="button" className="btn btn-primary" onClick={onRetry}>
          {retryLabel}
        </button>
        <Link className="btn" to="/">
          Back to Home
        </Link>
      </div>
    </div>
  );
}
