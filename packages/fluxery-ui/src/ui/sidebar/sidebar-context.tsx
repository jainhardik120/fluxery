import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

/** State exposed by the sidebar context. */
type SidebarContextType = {
  /** The ID of the currently active tab. */
  currentTab: string;
  /** Switches the active tab to the given ID. */
  setTab: (tabId: string) => void;
  /** List of all registered tab IDs in the sidebar. */
  availableTabs: string[];
};

const SidebarContext = createContext<SidebarContextType | null>(null);

/**
 * Hook to access sidebar state.
 *
 * Returns the currently active tab ID, a function to change tabs, and the list
 * of available tab IDs.
 *
 * @throws {Error} If called outside of a `FluxerySidebar`.
 *
 * @example
 * ```tsx
 * const { currentTab, setTab, availableTabs } = useFluxerySidebar();
 * ```
 */
export const useFluxerySidebar = () => {
  const context = useContext(SidebarContext);
  if (context === null) {
    throw new Error('useSidebar must be used within a SidebarProvider');
  }
  return context;
};

/** Internal provider that manages sidebar tab state. */
export const SidebarProvider = ({
  children,
  defaultTab,
  availableTabs,
}: {
  children: ReactNode;
  /** The tab ID selected on mount. */
  defaultTab: string;
  /** List of all registered tab IDs. */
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

/**
 * Hook that automatically switches to a sidebar tab when the selection key changes.
 *
 * Useful for tabs like "Info" that should activate when a node is selected.
 * The tab switch only fires when `autoSelectKey` changes to a truthy value.
 *
 * @param tabId - The ID of the tab to auto-select.
 * @param autoSelectKey - A key that triggers selection when it changes. Pass `null`, `undefined`, or `false` to disable.
 *
 * @example
 * ```tsx
 * useSidebarTabAutoSelect('info', selectedNode);
 * ```
 */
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
