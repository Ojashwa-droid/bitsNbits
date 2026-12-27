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
  optionButtonRefs?: React.MutableRefObject<Array<HTMLButtonElement | null>>;
  inlineError?: string;
  children?: ReactNode;
}

export function QuestionCard({
  question,
  displayOrder,
  selected,
  submitted,
  correctIndexes,
  onToggleOption,
  optionButtonRefs,
  inlineError,
  children,
}: QuestionCardProps) {
  const isMSQ = question.type === 'MSQ';

  return (
    <section className="question-panel" aria-label="Question">
      <div className={`quiz-type-banner${isMSQ ? ' is-msq' : ''}`}>
        <span className="quiz-type-label">{isMSQ ? 'MSQ — Multi select' : 'MCQ — Single select'}</span>
        <span className="quiz-type-rule">{isMSQ ? 'Select all that apply (exact match)' : 'Select one answer'}</span>
      </div>
      <h1 className="quiz-stem">
        <RichText text={question.stem} />
      </h1>
      <div className="options-list" role={isMSQ ? 'group' : 'radiogroup'} aria-label="Answer options">
        {displayOrder.map((origIdx, displayPos) => (
          <OptionItem
            key={`${question.id}-${origIdx}`}
            displayPos={displayPos}
            text={question.options[origIdx]}
            isMSQ={isMSQ}
            selected={selected.includes(origIdx)}
            submitted={submitted}
            isCorrectOption={submitted && correctIndexes.includes(origIdx)}
            onSelect={() => onToggleOption(displayPos)}
            buttonRef={(el) => {
              if (optionButtonRefs) optionButtonRefs.current[displayPos] = el;
            }}
          />
        ))}
      </div>
      {inlineError && (
        <p className="inline-notice is-error mt-sm" role="alert">
          {inlineError}
        </p>
      )}
      {children}
    </section>
  );
}
