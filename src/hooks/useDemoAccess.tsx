import { createContext, useContext, useState, type ReactNode } from 'react';

const DemoAccessContext = createContext<{
  active: boolean;
  startDemo: () => void;
  endDemo: () => void;
} | null>(null);

export function DemoAccessProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState(false);
  return (
    <DemoAccessContext.Provider value={{
      active,
      startDemo: () => setActive(true),
      endDemo: () => setActive(false),
    }}>
      {children}
    </DemoAccessContext.Provider>
  );
}

export function useDemoAccess() {
  const access = useContext(DemoAccessContext);
  if (!access) throw new Error('Demo access requires DemoAccessProvider');
  return access;
}
