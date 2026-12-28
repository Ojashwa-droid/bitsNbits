import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type FormEvent,
} from 'react';
import { useSearchParams } from 'react-router-dom';
import { getUploads, SUBJECT_CATALOG, uploadNotes } from '../api';
import { getUrlStateOverride } from '../api/client';
import { Layout } from '../components/Layout';
import { Illustration } from '../components/Illustration';
import { PageTransitionLink as Link } from '../components/PageTransition';
import { SegmentedControl } from '../components/SegmentedControl';
import { ErrorState, LoadingState } from '../components/StateViews';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { TAXONOMY_BY_CODE } from '../data/taxonomy';
import type { UploadBatch, UploadStage } from '../types';
import { formatBytes, formatShortDate } from '../utils/format';

const ALLOWED_EXT = ['pdf', 'jpg', 'jpeg', 'png'];
const MAX_BYTES = 20 * 1024 * 1024;
const STAGE_ORDER: Array<UploadStage['key']> = ['reading', 'generating', 'checking', 'done'];
const PIPELINE_STEPS: Array<{ key: UploadStage['key']; title: string; detail: string }> = [
  { key: 'reading', title: 'Reading pages', detail: 'Preparing the selected notes file.' },
  { key: 'generating', title: 'Generating', detail: 'Preparing practice items for the demo bank.' },
  { key: 'checking', title: 'Checking', detail: 'Running the prototype quality check.' },
  { key: 'done', title: 'Done', detail: 'The upload batch has been saved locally.' },
];

interface SelectionArrowProps {
  formRef: { current: HTMLFormElement | null };
  fromSelector: string;
  toSelector: string;
  active: boolean;
  revision: string;
}

function SelectionArrow({ formRef, fromSelector, toSelector, active, revision }: SelectionArrowProps) {
  const [geometry, setGeometry] = useState<{ width: number; height: number; path: string; head: string } | null>(null);

  useLayoutEffect(() => {
    const form = formRef.current;
    if (!active || !form) {
      setGeometry(null);
      return;
    }

    const update = () => {
      const source = form.querySelector<HTMLElement>(fromSelector);
      const target = form.querySelector<HTMLElement>(toSelector);
      if (!source || !target) {
        setGeometry(null);
        return;
      }

      const formRect = form.getBoundingClientRect();
      const sourceRect = source.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      const x1 = sourceRect.left + sourceRect.width / 2 - formRect.left;
      const y1 = sourceRect.bottom - formRect.top + 2;
      const x2 = targetRect.left + targetRect.width / 2 - formRect.left;
      const y2 = targetRect.top - formRect.top - 3;
      const distance = y2 - y1;

      if (distance < 12) {
        setGeometry(null);
        return;
      }

      const curve = Math.min(52, distance * 0.48);
      setGeometry({
        width: formRect.width,
        height: formRect.height,
        path: `M ${x1} ${y1} C ${x1} ${y1 + curve}, ${x2} ${y2 - curve}, ${x2} ${y2 - 7}`,
        head: `M ${x2 - 7} ${y2 - 15} L ${x2} ${y2 - 4} L ${x2 + 7} ${y2 - 15} Z`,
      });
    };

    update();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    observer?.observe(form);
    const source = form.querySelector<HTMLElement>(fromSelector);
    const target = form.querySelector<HTMLElement>(toSelector);
    if (source) observer?.observe(source);
    if (target) observer?.observe(target);
    window.addEventListener('resize', update);

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [active, formRef, fromSelector, toSelector, revision]);

  if (!geometry) return null;
  return (
    <svg
      className="upload-selection-arrow"
      width={geometry.width}
      height={geometry.height}
      viewBox={`0 0 ${geometry.width} ${geometry.height}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path d={geometry.path} />
      <path className="upload-selection-arrow-head" d={geometry.head} />
    </svg>
  );
}

export function UploadPage() {
  useDocumentTitle('Upload Notes | bitsNbits');
  const [searchParams, setSearchParams] = useSearchParams();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const formRef = useRef<HTMLFormElement | null>(null);
  const processRef = useRef<HTMLElement | null>(null);
  const initialSubject = searchParams.get('subject') || 'DBMS';
  const validCodes = SUBJECT_CATALOG.map((subject) => subject.code);

  const [selectedSubject, setSelectedSubject] = useState(validCodes.includes(initialSubject) ? initialSubject : 'DBMS');
  const [selectedTopic, setSelectedTopic] = useState('');
  const [selectedSubtopic, setSelectedSubtopic] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [formError, setFormError] = useState('');
  const [uploadFailed, setUploadFailed] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [pipelinePct, setPipelinePct] = useState(0);
  const [activeStageKey, setActiveStageKey] = useState<UploadStage['key'] | null>(null);
  const [doneAll, setDoneAll] = useState(false);
  const [lastBatch, setLastBatch] = useState<UploadBatch | null>(null);
  const [uploads, setUploads] = useState<UploadBatch[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const taxonomy = TAXONOMY_BY_CODE.get(selectedSubject);
  const topics = taxonomy?.topics ?? [];
  const chosenTopic = topics.find((topic) => topic.topic === selectedTopic);
  const subtopics = chosenTopic?.subtopics ?? [];
  const stateParam = searchParams.get('state') || '';
  const showProcess = isProcessing || uploadFailed || Boolean(lastBatch);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    setHistoryError(null);
    try {
      setUploads(await getUploads());
    } catch (err) {
      setHistoryError(err instanceof Error ? err.message : 'Unable to read upload batches.');
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => { void loadHistory(); }, [loadHistory, stateParam]);

  useEffect(() => {
    if (!isProcessing || !processRef.current) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    processRef.current.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'nearest' });
  }, [isProcessing]);

  const handleRetryHistory = () => {
    if (getUrlStateOverride() === 'error') {
      const next = new URLSearchParams(searchParams);
      next.delete('state');
      setSearchParams(next, { replace: true });
      return;
    }
    void loadHistory();
  };

  const applyFile = (file: File | null) => {
    setFormError('');
    setUploadFailed(false);
    if (!file) {
      setSelectedFile(null);
      return;
    }
    const ext = file.name.includes('.') ? (file.name.split('.').pop() || '').toLowerCase() : '';
    if (!ALLOWED_EXT.includes(ext)) {
      setFormError(`“${file.name}” is not a supported file. Choose a PDF, JPG, JPEG, or PNG.`);
      return;
    }
    if (file.size > MAX_BYTES) {
      setFormError('This file is larger than 20 MB. Choose a smaller file or split the notes into batches.');
      return;
    }
    setSelectedFile(file);
  };

  const resetPipeline = () => {
    setPipelinePct(0);
    setActiveStageKey(null);
    setDoneAll(false);
    setLastBatch(null);
    setUploadFailed(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragOver(false);
    if (!isProcessing) applyFile(event.dataTransfer.files?.[0] ?? null);
  };

  const runUpload = async () => {
    if (isProcessing) return;
    setFormError('');
    setUploadFailed(false);
    if (!selectedFile) {
      setFormError('Choose a PDF, JPG, JPEG, or PNG file before starting the upload.');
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
          topic: selectedTopic || undefined,
          subtopic: selectedSubtopic || undefined,
          noteType: 'lecture',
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
      setUploadFailed(true);
      setActiveStageKey('reading');
      setPipelinePct(0);
      setDoneAll(false);
      setFormError(err instanceof Error ? err.message : 'The prototype upload failed. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await runUpload();
  };

  const activeStageIdx = activeStageKey ? STAGE_ORDER.indexOf(activeStageKey) : -1;
  const barStyle = { '--progress': String(pipelinePct / 100) } as CSSProperties;

  return (
    <Layout footerLinks={[{ label: 'Home', to: '/' }, { label: 'Quiz', to: '/quiz' }, { label: 'Progress', to: '/progress' }]}>
      <header className="page-head upload-page-head">
        <span className="kicker">Notes pipeline · GATE CS 2027</span>
        <h1 className="page-title">Upload notes</h1>
        <p className="page-subtitle">Choose a subject, focus the topic, and add your study material.</p>
      </header>

      <div className="upload-layout reveal">
        <form ref={formRef} className="upload-form" onSubmit={handleSubmit} noValidate>
          <section className="upload-choice-section" aria-labelledby="upload-subject-heading">
            <div className="upload-choice-heading">
              <h2 id="upload-subject-heading">Subject</h2>
            </div>
            <SegmentedControl
              className="upload-subject-options"
              ariaLabel="GATE CS subject"
              options={SUBJECT_CATALOG.map((subject) => ({ value: subject.code, label: subject.name }))}
              value={selectedSubject}
              onChange={(code) => {
                setSelectedSubject(code);
                setSelectedTopic('');
                setSelectedSubtopic('');
              }}
              disabled={isProcessing}
            />
          </section>

          <section className="upload-choice-section" aria-labelledby="upload-topic-heading">
            <div className="upload-choice-heading">
              <h2 id="upload-topic-heading">Topic</h2>
            </div>
            <SegmentedControl
              className="upload-topic-options"
              labelledBy="upload-topic-heading"
              options={[
                { value: '', label: 'No specific topic' },
                ...topics.map((topic) => ({ value: topic.topic, label: topic.topic })),
              ]}
              value={selectedTopic}
              onChange={(topic) => {
                setSelectedTopic(topic);
                setSelectedSubtopic('');
              }}
              disabled={isProcessing}
            />
          </section>

          {chosenTopic && (
            <section className="upload-choice-section upload-subtopic-section" aria-labelledby="upload-subtopic-heading">
              <div className="upload-choice-heading">
                <h2 id="upload-subtopic-heading">Subtopic</h2>
              </div>
              <SegmentedControl
                className="upload-subtopic-options"
                labelledBy="upload-subtopic-heading"
                options={[
                  { value: '', label: 'No specific subtopic' },
                  ...subtopics.map((subtopic) => ({ value: subtopic, label: subtopic })),
                ]}
                value={selectedSubtopic}
                onChange={setSelectedSubtopic}
                disabled={isProcessing}
              />
            </section>
          )}

          <div className="field-group">
            <div
              className={`upload-dropzone${dragOver ? ' is-dragover' : ''}${selectedFile ? ' has-file' : ''}${isProcessing ? ' is-disabled' : ''}`}
              role="group"
              aria-labelledby="upload-file-label upload-dropzone-title"
              onDragEnter={(event) => { event.preventDefault(); if (!isProcessing) setDragOver(true); }}
              onDragOver={(event) => { event.preventDefault(); if (!isProcessing) setDragOver(true); }}
              onDragLeave={(event) => { event.preventDefault(); setDragOver(false); }}
              onDrop={handleDrop}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                hidden
                onChange={(event) => {
                  const file = event.target.files?.[0] ?? null;
                  if (file) applyFile(file);
                  event.target.value = '';
                }}
              />
              {!selectedFile && !isProcessing && (
                <Illustration name="text-files" maxWidthDesktop={190} maxWidthMobile={150} className="illustration-upload" />
              )}
              <span className="upload-dropzone-title" id="upload-dropzone-title">
                {dragOver ? 'Release to add this file' : selectedFile ? 'File ready' : 'Drop your notes here'}
              </span>
              <span className="upload-dropzone-rules" id="upload-file-label">Notes file · PDF, JPG, JPEG, or PNG · up to 20 MB</span>
              <span className="upload-dropzone-hint">
                {selectedFile ? 'Replace this file or remove it.' : 'or choose a file from your device'}
              </span>
              {selectedFile && (
                <div className="upload-selected-file">
                  <span className="upload-file-symbol" aria-hidden="true">{selectedFile.name.split('.').pop()?.toUpperCase()}</span>
                  <span className="upload-selected-meta">
                    <strong title={selectedFile.name}>{selectedFile.name}</strong>
                    <span>{selectedFile.name.split('.').pop()?.toUpperCase()} · {formatBytes(selectedFile.size)}</span>
                  </span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={isProcessing}
                    onClick={() => { setSelectedFile(null); setFormError(''); setUploadFailed(false); }}
                    aria-label={`Remove ${selectedFile.name}`}
                  >Remove</button>
                </div>
              )}
              <button
                type="button"
                className="btn btn-secondary btn-sm upload-browse-button"
                disabled={isProcessing}
                onClick={() => fileInputRef.current?.click()}
              >{selectedFile ? 'Replace file' : 'Browse files'}</button>
            </div>
          </div>

          {formError && (
            <div className="inline-notice is-error upload-error" role="alert">
              <span>{formError}</span>
              {uploadFailed && selectedFile && (
                <button type="button" className="btn btn-secondary btn-sm" disabled={isProcessing} onClick={() => {
                  if (getUrlStateOverride() === 'error') {
                    const next = new URLSearchParams(searchParams);
                    next.delete('state');
                    setSearchParams(next, { replace: true });
                  }
                  void runUpload();
                }}>Retry upload</button>
              )}
            </div>
          )}

          <div className="upload-submit-row">
            <button type="submit" className="btn btn-primary upload-submit" disabled={isProcessing}>
              {isProcessing ? 'Preparing batch…' : 'Upload notes'}
            </button>
            <span className="upload-submit-hint">Prototype only: file details are recorded locally; file contents aren’t read.</span>
          </div>

          <SelectionArrow
            formRef={formRef}
            fromSelector=".upload-subject-options .seg-btn[aria-checked='true']"
            toSelector=".upload-topic-options .seg-btn[aria-checked='true']"
            active={Boolean(selectedTopic)}
            revision={`${selectedSubject}:${selectedTopic}`}
          />
          <SelectionArrow
            formRef={formRef}
            fromSelector=".upload-topic-options .seg-btn[aria-checked='true']"
            toSelector=".upload-subtopic-options .seg-btn[aria-checked='true']"
            active={Boolean(selectedTopic && selectedSubtopic)}
            revision={`${selectedTopic}:${selectedSubtopic}`}
          />
        </form>

        {showProcess && (
          <section ref={processRef} className="upload-process-panel" aria-labelledby="upload-processing-heading" aria-live="polite">
            {isProcessing && <Illustration name="data-extraction" maxWidthDesktop={230} maxWidthMobile={170} className="illustration-processing" />}
            <div className="upload-process-heading">
              <div>
                <span className="upload-process-kicker">Upload status</span>
                <h2 id="upload-processing-heading">{uploadFailed ? 'Upload paused' : doneAll ? 'Batch complete' : 'Preparing your batch'}</h2>
              </div>
              <span className={`upload-status-tag${uploadFailed ? ' is-error' : doneAll ? ' is-complete' : ' is-running'}`}>
                {uploadFailed ? 'Failed' : doneAll ? 'Complete' : 'In progress'}
              </span>
            </div>
            <p className="upload-prototype-note">The stages and batch counts are simulated. Built-in sample questions may be added for supported subjects; your file contents are not read.</p>
            <div className="upload-progress-labels">
              <span>{uploadFailed ? 'The prototype could not finish this upload.' : activeStageKey ? PIPELINE_STEPS[activeStageIdx]?.title : 'Waiting for a file'}</span>
              <span className="meta-mono">{pipelinePct}%</span>
            </div>
            <div className="pipeline-progress-bar upload-progress-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pipelinePct} aria-label="Simulated upload progress">
              <div className="pipeline-progress-fill" style={barStyle} />
            </div>
            <ol className="upload-pipeline-list">
              {PIPELINE_STEPS.map((step, index) => {
                const stepIndex = STAGE_ORDER.indexOf(step.key);
                const isComplete = doneAll || (activeStageIdx >= 0 && stepIndex < activeStageIdx);
                const isActive = !doneAll && !uploadFailed && isProcessing && stepIndex === activeStageIdx;
                const isFailed = uploadFailed && step.key === 'reading';
                const status = isFailed ? 'Failed' : isComplete ? 'Complete' : isActive ? 'Running' : 'Waiting';
                return (
                  <li key={step.key} className={`upload-pipeline-step${isComplete ? ' is-done' : ''}${isActive ? ' is-active' : ''}${isFailed ? ' is-failed' : ''}`}>
                    <span className="upload-step-indicator" aria-hidden="true">{isComplete ? '✓' : String(index + 1).padStart(2, '0')}</span>
                    <span className="upload-step-copy"><strong>{step.title}</strong><small>{step.detail}</small></span>
                    <span className="upload-step-status">{status}</span>
                  </li>
                );
              })}
            </ol>

            {lastBatch && (
              <div className="upload-complete-summary" role="status">
                <div className="upload-summary-topline"><span className="upload-process-kicker">Batch saved</span><span>{lastBatch.fileName}</span></div>
                <dl className="upload-summary-grid">
                  <div><dt>Subject</dt><dd>{SUBJECT_CATALOG.find((item) => item.code === lastBatch.subject)?.name ?? lastBatch.subject}</dd></div>
                  {lastBatch.topic && <div><dt>Topic</dt><dd>{lastBatch.topic}</dd></div>}
                  {lastBatch.subtopic && <div><dt>Subtopic</dt><dd>{lastBatch.subtopic}</dd></div>}
                  <div><dt>Questions added</dt><dd>{lastBatch.addedCount}</dd></div>
                  <div><dt>Questions dropped</dt><dd>{lastBatch.droppedCount}</dd></div>
                </dl>
                {lastBatch.dropReasons.length > 0 && <p className="upload-drop-reasons">Dropped: {lastBatch.dropReasons.join(' · ')}</p>}
                {lastBatch.addedCount > 0 ? (
                  <Link className="btn btn-primary upload-summary-primary" to={`/quiz?subject=${encodeURIComponent(lastBatch.subject)}`}>Start practising</Link>
                ) : (
                  <p className="upload-no-questions">No sample questions are available for this subject in the current prototype.</p>
                )}
                <button type="button" className="btn btn-secondary upload-another" onClick={() => { setSelectedFile(null); setFormError(''); resetPipeline(); }}>Upload another</button>
              </div>
            )}
          </section>
        )}

        <section className="upload-history-section" aria-labelledby="upload-history-heading">
          <div className="upload-process-heading">
            <div><span className="upload-process-kicker">Your batches</span><h2 id="upload-history-heading">Recent uploads</h2></div>
            {!historyLoading && !historyError && <span className="upload-history-count">{uploads.length} {uploads.length === 1 ? 'batch' : 'batches'}</span>}
          </div>
          {historyLoading ? (
            <LoadingState label="Loading upload history…" rows={2} />
          ) : historyError ? (
            <ErrorState title="Could not load upload history" copy={historyError} onRetry={handleRetryHistory} />
          ) : uploads.length === 0 ? (
            <p className="upload-history-empty">Completed upload batches will appear here.</p>
          ) : (
            <ul className="upload-history-list">
              {uploads.map((upload) => (
                <li key={upload.id} className="upload-history-entry">
                  <div className="upload-history-entry-top">
                    <span className="upload-history-file" title={upload.fileName}>{upload.fileName}</span>
                    <time className="meta-mono is-sm is-nowrap" dateTime={upload.createdAt}>{formatShortDate(upload.createdAt)}</time>
                  </div>
                  <p className="upload-history-subject">{SUBJECT_CATALOG.find((subject) => subject.code === upload.subject)?.name ?? upload.subject}</p>
                  <div className="upload-history-meta">
                    {upload.topic && <><span aria-hidden="true">·</span><span>{upload.topic}</span></>}
                    {upload.subtopic && <><span aria-hidden="true">·</span><span>{upload.subtopic}</span></>}
                    <span><strong>+{upload.addedCount}</strong> added</span>
                    <span><strong>{upload.droppedCount}</strong> dropped</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </Layout>
  );
}
