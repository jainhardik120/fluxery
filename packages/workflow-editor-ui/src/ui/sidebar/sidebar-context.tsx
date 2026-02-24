import { createContext, useContext, useState, type ReactNode } from 'react';

type SidebarContextType = {
  currentTab: string;
  setTab: (tabId: string) => void;
};

const SidebarContext = createContext<SidebarContextType | null>(null);

export const useSidebar = () => {
  const context = useContext(SidebarContext);
  if (context === null) {
    throw new Error('useSidebar must be used within a SidebarProvider');
  }
  return context;
};

export const SidebarProvider = ({
  children,
  defaultTab,
}: {
  children: ReactNode;
  defaultTab: string;
}) => {
  const [currentTab, setCurrentTab] = useState<string>(defaultTab);
  return (
    <SidebarContext.Provider
      value={{
        currentTab,
        setTab: setCurrentTab,
      }}
    >
      {children}
    </SidebarContext.Provider>
  );
};
