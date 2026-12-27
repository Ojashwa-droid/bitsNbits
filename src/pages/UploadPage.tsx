import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getUploads, NOTE_TYPES, SUBJECT_CATALOG, uploadNotes } from '../api';
import { getUrlStateOverride } from '../api/client';
import { Layout } from '../components/Layout';
import { SegmentedControl } from '../components/SegmentedControl';
import { ErrorState, LoadingState } from '../components/StateViews';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import type { UploadBatch, UploadStage } from '../types';
import { formatBytes, formatShortDate } from '../utils/format';

const ALLOWED_EXT = ['pdf', 'jpg', 'jpeg', 'png'];
const MAX_BYTES = 20 * 1024 * 1024;
const STAGE_ORDER: Array<UploadStage['key']> = ['reading', 'generating', 'checking', 'done'];

const PIPELINE_STEPS: Array<{ key: UploadStage['key']; title: string; detail: string }> = [
  { key: 'reading', title: 'Reading pages', detail: 'Extracting clean text, equations, and diagrams.' },
  { key: 'generating', title: 'Generating', detail: 'Drafting MCQ and MSQ items from key concepts.' },
  { key: 'checking', title: 'Checking', detail: 'Removing duplicates and ambiguous distractors.' },
  { key: 'done', title: 'Done', detail: 'Verified questions saved to your question bank.' },
];

export function UploadPage() {
  useDocumentTitle('Upload Notes — bitsNbits');
  const [searchParams, setSearchParams] = useSearchParams();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const initialSubj = searchParams.get('subject') || 'DBMS';
  const validCodes = SUBJECT_CATALOG.map((s) => s.code);

  const [selectedSubject, setSelectedSubject] = useState(validCodes.includes(initialSubj) ? initialSubj : 'DBMS');
  const [selectedNoteType, setSelectedNoteType] = useState('handwritten');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [formError, setFormError] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  const [pipelinePct, setPipelinePct] = useState(0);
  const [activeStageKey, setActiveStageKey] = useState<UploadStage['key'] | null>(null);
  const [doneAll, setDoneAll] = useState(false);
  const [lastBatch, setLastBatch] = useState<UploadBatch | null>(null);

  const [uploads, setUploads] = useState<UploadBatch[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const stateParam = searchParams.get('state') || '';

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const list = await getUploads();
      setUploads(list);
    } catch (err) {
      setHistoryError(err instanceof Error ? err.message : 'Unable to read upload batches.');
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory, stateParam]);

  const handleRetryHistory = () => {
    if (getUrlStateOverride() === 'error') {
      const next = new URLSearchParams(searchParams);
      next.delete('state');
      setSearchParams(next, { replace: true });
      return;
    }
    loadHistory();
  };

  const applyFile = (file: File | null) => {
    setFormError('');
    if (!file) {
      setSelectedFile(null);
      return;
    }
    const parts = file.name.split('.');
    const ext = parts.length > 1 ? (parts.pop() || '').toLowerCase() : '';
    if (!ALLOWED_EXT.includes(ext)) {
      setSelectedFile(null);
      setFormError(`Unsupported file format ".${ext}". Please choose a PDF, JPG, or PNG file.`);
      return;
    }
    if (file.size > MAX_BYTES) {
      setSelectedFile(null);
      setFormError('File exceeds 20 MB limit. Compress the PDF or split it into smaller batches.');
      return;
    }
    setSelectedFile(file);
  };

  const resetPipeline = () => {
    setPipelinePct(0);
    setActiveStageKey(null);
    setDoneAll(false);
    setLastBatch(null);
  };

  const handleDrop = (ev: DragEvent<HTMLDivElement>) => {
    ev.preventDefault();
    setDragOver(false);
    if (isProcessing) return;
    const file = ev.dataTransfer.files?.[0];
    if (file) applyFile(file);
  };

  const handleDropzoneKeyDown = (ev: KeyboardEvent<HTMLDivElement>) => {
    if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      if (!isProcessing) fileInputRef.current?.click();
    }
  };

  const handleSubmit = async (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    if (isProcessing) return;
    setFormError('');

    if (!selectedFile) {
      setFormError('Select a PDF, JPG, or PNG file before starting processing.');
      return;
    }

    setIsProcessing(true);
    setLastBatch(null);
    setDoneAll(false);
    try {
      const batch = await uploadNotes(
        {
          fileName: selectedFile.name,
          fileSize: selectedFile.size,
          subject: selectedSubject,
          noteType: selectedNoteType,
        },
        (stage) => {
          setActiveStageKey(stage.key);
          setPipelinePct(stage.pct);
          setDoneAll(stage.key === 'done');
        },
      );
      setActiveStageKey('done');
      setPipelinePct(100);
      setDoneAll(true);
      setLastBatch(batch);
      await loadHistory();
    } catch (err) {
      resetPipeline();
      setFormError(err instanceof Error ? err.message : 'Upload failed. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const activeStageIdx = activeStageKey ? STAGE_ORDER.indexOf(activeStageKey) : -1;
  const barStyle = { '--progress': String(pipelinePct / 100) } as CSSProperties;

  return (
    <Layout
      footerLinks={[
        { label: 'Home', to: '/' },
        { label: 'Quiz', to: '/quiz' },
        { label: 'Progress', to: '/progress' },
      ]}
    >
      <div className="page-head">
        <span className="kicker">Notes pipeline</span>
        <h1 className="page-title">Upload notes</h1>
        <p className="page-subtitle">
          Add PDF, JPG, or PNG pages to generate MCQ and MSQ recall questions locally.
        </p>
      </div>

      <div className="split-grid reveal">
        <form className="stack-lg" onSubmit={handleSubmit} noValidate>
          <div className="field-group">
            <span className="field-label" id="upload-subj-label">
              1. Subject
            </span>
            <SegmentedControl
              labelledBy="upload-subj-label"
              options={SUBJECT_CATALOG.map((s) => ({ value: s.code, label: s.shortName }))}
              value={selectedSubject}
              onChange={setSelectedSubject}
              disabled={isProcessing}
            />
          </div>

          <div className="field-group">
            <span className="field-label" id="upload-notetype-label">
              2. Note type
            </span>
            <SegmentedControl
              labelledBy="upload-notetype-label"
              options={NOTE_TYPES.map((n) => ({ value: n.id, label: n.label }))}
              value={selectedNoteType}
              onChange={setSelectedNoteType}
              disabled={isProcessing}
            />
          </div>

          <div className="field-group">
            <span className="field-label">3. Notes file (PDF, JPG, PNG · max 20 MB)</span>
            <div
              className={`dropzone${dragOver ? ' is-dragover' : ''}`}
              role="button"
              tabIndex={0}
              aria-label="Select or drop a notes file"
              onClick={() => {
                if (!isProcessing) fileInputRef.current?.click();
              }}
              onKeyDown={handleDropzoneKeyDown}
              onDragEnter={(ev) => {
                ev.preventDefault();
                setDragOver(true);
              }}
              onDragOver={(ev) => {
                ev.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={(ev) => {
                ev.preventDefault();
                setDragOver(false);
              }}
              onDrop={handleDrop}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                hidden
                onChange={(ev) => {
                  const file = ev.target.files?.[0] || null;
                  if (file) applyFile(file);
                }}
              />
              <svg className="dropzone-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
                <path d="M12 16V4M12 4l-4 4M12 4l4 4M4 16v3h16v-3" />
              </svg>
              <div className="dropzone-title">Drop notes here or tap to browse</div>
              <div className="dropzone-sub">PDF scans, phone photos, or exported lecture slides</div>

              {selectedFile && (
                <div className="dropzone-file-slot">
                  <div className="file-selected-row">
                    <div className="file-selected-meta">
                      <div className="file-selected-name">{selectedFile.name}</div>
                      <div className="file-selected-size">{formatBytes(selectedFile.size)} · Ready to process</div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={isProcessing}
                      onClick={(ev) => {
                        ev.stopPropagation();
                        if (fileInputRef.current) fileInputRef.current.value = '';
                        applyFile(null);
                      }}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {formError && (
            <p className="inline-notice is-error" role="alert">
              {formError}
            </p>
          )}

          <button type="submit" className="btn btn-primary btn-block" disabled={isProcessing}>
            {isProcessing ? 'Processing…' : 'Upload and generate questions'}
          </button>
        </form>

        <aside className="flat-section stack-lg" aria-label="Processing pipeline and upload history">
          <div className="stack-md">
            <div className="panel-heading-bar is-flush">
              <h2 className="section-title">Pipeline</h2>
              <span className="meta-mono is-sm" aria-live="polite">
                {doneAll ? '100% · Done' : activeStageKey ? `${pipelinePct}%` : 'Idle'}
              </span>
            </div>

            <div
              className="pipeline-progress-bar"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={pipelinePct}
              aria-label="Upload processing progress"
            >
              <div className="pipeline-progress-fill" style={barStyle} />
            </div>

            <ol className="pipeline-list">
              {PIPELINE_STEPS.map((step, i) => {
                const stepIdx = STAGE_ORDER.indexOf(step.key);
                const isDone = doneAll || (activeStageIdx >= 0 && stepIdx < activeStageIdx);
                const isActive = !doneAll && stepIdx === activeStageIdx;
                return (
                  <li
                    key={step.key}
                    className={`pipeline-step${isDone ? ' is-done' : ''}${isActive ? ' is-active' : ''}`}
                  >
                    <span className="step-mark" aria-hidden="true">
                      {isDone ? '✓' : String(i + 1)}
                    </span>
                    <div>
                      <div className="step-title">{step.title}</div>
                      <div className="step-detail">{step.detail}</div>
                    </div>
                    <span className="step-status">{isDone ? 'Done' : isActive ? 'Running…' : 'Waiting'}</span>
                  </li>
                );
              })}
            </ol>

            {lastBatch && (
              <div className="stack-md reveal">
                <hr className="divider" />
                <div className="stats-strip">
                  <div className="stat-cell">
                    <span className="stat-label">Questions added</span>
                    <span className="stat-value">{lastBatch.addedCount}</span>
                    <span className="stat-sub">Saved to {lastBatch.subject}</span>
                  </div>
                  <div className="stat-cell">
                    <span className="stat-label">Questions dropped</span>
                    <span className="stat-value">{lastBatch.droppedCount}</span>
                    <span className="stat-sub">Quality check filtered</span>
                  </div>
                </div>
                <p className="source-hint">
                  File: {lastBatch.fileName} · Type: {lastBatch.noteType}
                  {lastBatch.dropReasons.length > 0 ? ` · Dropped: ${lastBatch.dropReasons.join(' · ')}` : ''}
                </p>
                <div className="btn-row btn-row-stack-mobile">
                  <Link className="btn btn-primary" to={`/quiz?subject=${encodeURIComponent(lastBatch.subject)}`}>
                    Start {lastBatch.subject} quiz
                  </Link>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      if (fileInputRef.current) fileInputRef.current.value = '';
                      applyFile(null);
                      resetPipeline();
                    }}
                  >
                    Upload another
                  </button>
                </div>
              </div>
            )}
          </div>

          <section className="stack-sm" aria-label="Upload history">
            <div className="panel-heading-bar is-flush">
              <h2 className="section-title">Recent uploads</h2>
              <span className="meta-mono is-sm">
                {uploads.length} {uploads.length === 1 ? 'batch' : 'batches'}
              </span>
            </div>

            {historyLoading ? (
              <LoadingState label="Loading upload history…" rows={2} />
            ) : historyError ? (
              <ErrorState
                title="Could not load upload history"
                copy={historyError}
                onRetry={handleRetryHistory}
              />
            ) : uploads.length === 0 ? (
              <p className="copy-muted is-prose">
                No uploaded notes yet. Processed batches will appear here with added and dropped counts.
              </p>
            ) : (
              <div>
                {uploads.map((u) => (
                  <div key={u.id} className="upload-history-row">
                    <div className="upload-history-top">
                      <span className="upload-history-file">{u.fileName}</span>
                      <span className="meta-mono is-sm is-nowrap">{formatShortDate(u.createdAt)}</span>
                    </div>
                    <div className="meta-line">
                      <span>{u.subject}</span>
                      <span className="meta-sep" aria-hidden="true">
                        ·
                      </span>
                      <span>{u.noteType}</span>
                      <span className="meta-sep" aria-hidden="true">
                        ·
                      </span>
                      <span>
                        <strong>+{u.addedCount}</strong> added
                      </span>
                      <span className="meta-sep" aria-hidden="true">
                        ·
                      </span>
                      <span>{u.droppedCount} dropped</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </aside>
      </div>
    </Layout>
  );
}
