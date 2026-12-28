import { useLayoutEffect, useState, type RefObject } from 'react';

export interface ResponsiveChartLayout {
  width: number;
  plotHeight: number;
}

export function useResponsiveChartLayout(ref: RefObject<HTMLElement | null>): ResponsiveChartLayout {
  const [layout, setLayout] = useState<ResponsiveChartLayout>({ width: 560, plotHeight: 220 });

  useLayoutEffect(() => {
    const container = ref.current;
    if (!container) return;

    const update = () => {
      const width = container.getBoundingClientRect().width;
      const plotHeight = window.innerWidth < 720 ? 180 : 220;
      if (width <= 0) return;
      setLayout((current) =>
        Math.abs(current.width - width) < 0.25 && current.plotHeight === plotHeight
          ? current
          : { width, plotHeight },
      );
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(container);
    window.addEventListener('resize', update);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [ref]);

  return layout;
}
