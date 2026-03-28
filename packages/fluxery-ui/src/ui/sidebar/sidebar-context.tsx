import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

type SidebarContextType = {
  currentTab: string;
  setTab: (tabId: string) => void;
  availableTabs: string[];
};

const SidebarContext = createContext<SidebarContextType | null>(null);

export const useFluxerySidebar = () => {
  const context = useContext(SidebarContext);
  if (context === null) {
    throw new Error('useSidebar must be used within a SidebarProvider');
  }
  return context;
};

export const SidebarProvider = ({
  children,
  defaultTab,
  availableTabs,
}: {
  children: ReactNode;
  defaultTab: string;
  availableTabs: string[];
}) => {
  const [currentTab, setCurrentTab] = useState<string>(defaultTab);

  return (
    <SidebarContext.Provider
      value={{
        currentTab,
        setTab: setCurrentTab,
        availableTabs,
      }}
    >
      {children}
    </SidebarContext.Provider>
  );
};

export const useSidebarTabAutoSelect = (
  tabId: string,
  autoSelectKey: string | number | boolean | null | undefined,
) => {
  const { currentTab, setTab, availableTabs } = useFluxerySidebar();
  const previousAutoSelectKeyRef = useRef<typeof autoSelectKey>(undefined);

  useEffect(() => {
    const isEnabled =
      autoSelectKey !== false && autoSelectKey !== null && autoSelectKey !== undefined;
    const didSelectionChange = !Object.is(previousAutoSelectKeyRef.current, autoSelectKey);

    if (isEnabled && didSelectionChange && availableTabs.includes(tabId) && currentTab !== tabId) {
      setTab(tabId);
    }

    previousAutoSelectKeyRef.current = autoSelectKey;
  }, [autoSelectKey, availableTabs, currentTab, setTab, tabId]);
};
