import { useLayoutEffect, useState } from 'react';

interface SelectionArrowProps {
  formRef: { current: HTMLFormElement | null };
  fromSelector: string;
  toSelector: string;
  active: boolean;
  revision: string;
}

export function SelectionArrow({ formRef, fromSelector, toSelector, active, revision }: SelectionArrowProps) {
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
