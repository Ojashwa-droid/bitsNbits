import type { ReactNode } from 'react';
import type { Question } from '../types';
import { OptionItem } from './OptionItem';
import { RichText } from './RichText';

interface QuestionCardProps {
  question: Question;
  displayOrder: number[];
  selected: number[];
  submitted: boolean;
  correctIndexes: number[];
  onToggleOption: (displayPos: number) => void;
  optionInputRefs?: React.MutableRefObject<Array<HTMLInputElement | null>>;
  inlineError?: string;
  paused?: boolean;
  onResume?: () => void;
  children?: ReactNode;
}

export function QuestionCard({
  question,
  displayOrder,
  selected,
  submitted,
  correctIndexes,
  onToggleOption,
  optionInputRefs,
  inlineError,
  paused = false,
  onResume,
  children,
}: QuestionCardProps) {
  const isMSQ = question.type === 'MSQ';

  return (
    <section className="question-panel quiz-question-flow" aria-label="Question">
      <div className="quiz-question-pausable">
        <h1 className="quiz-stem">
          <RichText text={question.stem} />
        </h1>
        <div className="options-list" role={isMSQ ? 'group' : 'radiogroup'} aria-label="Answer options">
          {displayOrder.map((origIdx, displayPos) => (
            <OptionItem
              key={`${question.id}-${origIdx}`}
              questionId={question.id}
              questionType={question.type}
              displayPos={displayPos}
              text={question.options[origIdx]}
              selected={selected.includes(origIdx)}
              submitted={submitted}
              isCorrectOption={submitted && correctIndexes.includes(origIdx)}
              onSelect={() => onToggleOption(displayPos)}
              inputRef={(el) => {
                if (optionInputRefs) optionInputRefs.current[displayPos] = el;
              }}
            />
          ))}
        </div>
        {inlineError && (
          <p className="inline-notice is-error mt-sm" role="alert">
            {inlineError}
          </p>
        )}
        {paused && (
          <div className="quiz-paused-overlay" role="status" aria-live="polite">
            <strong>Paused</strong>
            <button type="button" className="btn btn-primary" onClick={onResume}>Resume</button>
          </div>
        )}
      </div>
      {children}
    </section>
  );
}
