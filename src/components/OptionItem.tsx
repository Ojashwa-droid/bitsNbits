import { optionLetter } from '../utils/format';
import { RichText } from './RichText';

interface OptionItemProps {
  displayPos: number;
  text: string;
  isMSQ: boolean;
  selected: boolean;
  submitted: boolean;
  isCorrectOption: boolean;
  showUnselectedCorrect?: boolean;
  onSelect: () => void;
  buttonRef?: (el: HTMLButtonElement | null) => void;
}

export function OptionItem({
  displayPos,
  text,
  isMSQ,
  selected,
  submitted,
  isCorrectOption,
  showUnselectedCorrect = false,
  onSelect,
  buttonRef,
}: OptionItemProps) {
  const classes = ['option-btn'];
  let indicatorText = '';
  let stateTag = '';

  if (!submitted) {
    if (selected) {
      classes.push('is-selected');
      indicatorText = isMSQ ? '✓' : '';
    }
  } else if (isCorrectOption && selected) {
    classes.push('is-correct');
    indicatorText = '✓';
    stateTag = 'Correct';
  } else if (isCorrectOption && !selected) {
    classes.push(showUnselectedCorrect && !isMSQ ? 'is-correct' : 'is-missed');
    indicatorText = '✓';
    stateTag = showUnselectedCorrect && !isMSQ ? 'Correct' : 'Missed';
  } else if (!isCorrectOption && selected) {
    classes.push('is-wrong');
    indicatorText = '×';
    stateTag = 'Your answer · Wrong';
  } else {
    classes.push('is-dimmed');
  }

  return (
    <button
      ref={buttonRef}
      type="button"
      className={classes.join(' ')}
      role={isMSQ ? 'checkbox' : 'radio'}
      aria-checked={selected}
      disabled={submitted}
      onClick={onSelect}
    >
      <span className="option-key">{optionLetter(displayPos)}</span>
      <span className="option-text">
        <RichText text={text} />
      </span>
      <span className="option-trailing">
        {stateTag ? <span className="option-state-tag">{stateTag}</span> : null}
        <span className={`option-indicator${isMSQ ? '' : ' is-radio'}`} aria-hidden="true">
          {indicatorText}
        </span>
      </span>
    </button>
  );
}
