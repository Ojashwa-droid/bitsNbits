import type { SubjectBarItem } from '../../types';
import { OptionPicker } from '../OptionPicker';

export function DashboardSubjectPicker({ value, subjects, onChange }: {
  value: string;
  subjects: SubjectBarItem[];
  onChange: (value: string) => void;
}) {
  return (
    <OptionPicker value={value} label="Subject" onChange={onChange} options={[
      { value: 'ALL', label: 'Overall' },
      ...subjects.map((item) => ({ value: item.code, label: item.name, muted: item.questionCount === 0 })),
    ]} />
  );
}
