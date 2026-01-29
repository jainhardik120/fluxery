'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';

import { createPortal } from 'react-dom';

interface HeaderPortalContextType {
  portalRef: HTMLDivElement | null;
  setPortalRef: (ref: HTMLDivElement | null) => void;
}

const HeaderPortalContext = createContext<HeaderPortalContextType | undefined>(undefined);

export const HeaderPortalProvider = ({ children }: { children: ReactNode }) => {
  const [portalRef, setPortalRef] = useState<HTMLDivElement | null>(null);

  return (
    <HeaderPortalContext.Provider value={{ portalRef, setPortalRef }}>
      {children}
    </HeaderPortalContext.Provider>
  );
};

export const useHeaderPortal = () => {
  const context = useContext(HeaderPortalContext);
  if (context === undefined) {
    throw new Error('useHeaderPortal must be used within HeaderPortalProvider');
  }
  return context;
};

export const HeaderPortalTarget = () => {
  const { setPortalRef } = useHeaderPortal();
  return <div ref={setPortalRef} className="flex items-center gap-2" />;
};

export const HeaderPortal = ({ children }: { children: ReactNode }) => {
  const { portalRef } = useHeaderPortal();
  if (portalRef === null) {
    return null;
  }
  return createPortal(children, portalRef);
};
