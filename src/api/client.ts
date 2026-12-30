import type { StateOverride } from '../types';
import { normalizeSubjectName, normalizeTopicName } from '../data/taxonomy';

/**
 * Storage keys intentionally preserve the original `byterecall_*_v1` names
 * so saved progress from before the rename/port is never lost.
 */
export const STORAGE_KEYS = {
  questions: 'byterecall_questions_v1',
  attempts: 'byterecall_attempts_v1',
  uploads: 'byterecall_uploads_v1',
  reports: 'byterecall_reports_v1',
  activeQuiz: 'byterecall_active_quiz_v1',
  lastResult: 'byterecall_last_result_v1',
  historySeeded: 'byterecall_history_seeded_v1',
  theme: 'byterecall_theme_v1',
  auth: 'byterecall_auth_v1',
} as const;

export function getUrlStateOverride(): StateOverride {
  try {
    const params = new URLSearchParams(window.location.search);
    const s = (params.get('state') || '').toLowerCase();
    if (s === 'loading' || s === 'empty' || s === 'error' || s === 'dashboard-no-answers') {
      return s;
    }
  } catch {
    /* ignore URL parse errors */
  }
  return '';
}

export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

export function maybeInjectErrorOrDelay(baseMs: number): Promise<void> {
  const override = getUrlStateOverride();
  if (override === 'loading') {
    return delay(18000);
  }
  if (override === 'error') {
    return delay(220).then(() => {
      throw new Error('Could not reach your study store. Please retry in a moment.');
    });
  }
  return delay(baseMs);
}

export function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    const studyKeys: string[] = [STORAGE_KEYS.questions, STORAGE_KEYS.attempts, STORAGE_KEYS.uploads,
      STORAGE_KEYS.activeQuiz, STORAGE_KEYS.lastResult];
    if (!studyKeys.includes(key)) return parsed as T;
    const migrate = (value: unknown): unknown => {
      if (Array.isArray(value)) return value.map(migrate);
      if (!value || typeof value !== 'object') return value;
      const record = Object.fromEntries(Object.entries(value).map(([k, v]) => [k, migrate(v)]));
      if (typeof record.subject === 'string') {
        record.subject = normalizeSubjectName(record.subject);
        if (typeof record.topic === 'string') record.topic = normalizeTopicName(record.subject as string, record.topic);
      }
      return record;
    };
    const migrated = migrate(parsed) as T;
    const serialized = JSON.stringify(migrated);
    if (serialized !== raw) {
      try { window.localStorage.setItem(key, serialized); } catch { /* storage may be read-only */ }
    }
    return migrated;
  } catch {
    return fallback;
  }
}

export function writeStorage<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore quota errors in private mode */
  }
}

export function removeStorage(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* ignore storage errors */
  }
}

export function clone<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj)) as T;
}
