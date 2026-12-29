import { optionLetter } from '../utils/format';
import type { QuestionType } from '../types';
import { RichText } from './RichText';

interface OptionItemProps {
  questionId: string;
  questionType: QuestionType;
  displayPos: number;
  text: string;
  selected: boolean;
  submitted: boolean;
  isCorrectOption: boolean;
  showUnselectedCorrect?: boolean;
  onSelect: () => void;
  inputRef?: (el: HTMLInputElement | null) => void;
}

export function OptionItem({
  questionId,
  questionType,
  displayPos,
  text,
  selected,
  submitted,
  isCorrectOption,
  showUnselectedCorrect = false,
  onSelect,
  inputRef,
}: OptionItemProps) {
  const isMSQ = questionType === 'MSQ';
  const classes = ['option-btn'];
  let stateTag = '';

  if (!submitted) {
    if (selected) {
      classes.push('is-selected');
    }
  } else if (isCorrectOption && selected) {
    classes.push('is-correct');
    stateTag = 'Correct';
  } else if (isCorrectOption && !selected) {
    classes.push(showUnselectedCorrect && !isMSQ ? 'is-correct' : 'is-missed');
    stateTag = showUnselectedCorrect && !isMSQ ? 'Correct' : 'Missed';
  } else if (!isCorrectOption && selected) {
    classes.push('is-wrong');
    stateTag = 'Your answer · Wrong';
  } else {
    classes.push('is-dimmed');
  }

  if (submitted) classes.push('is-disabled');

  return (
    <label className={classes.join(' ')}>
      <span className="option-key">{optionLetter(displayPos)}</span>
      <span className="option-text">
        <RichText text={text} />
      </span>
      <span className="option-trailing">
        {stateTag ? <span className="option-state-tag">{stateTag}</span> : null}
        <input
          ref={inputRef}
          className="option-indicator"
          type={isMSQ ? 'checkbox' : 'radio'}
          name={`question-${questionId}`}
          checked={selected}
          disabled={submitted}
          onChange={onSelect}
        />
      </span>
    </label>
  );
}
