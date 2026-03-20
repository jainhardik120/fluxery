import { useMemo, Children, isValidElement } from 'react';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@fluxery/design-system/components/tabs';

import { SidebarProvider, useSidebar } from './sidebar-context';

type SidebarTabMeta = {
  id: string;
  order: number;
  renderTrigger: (props: Record<string, unknown>) => React.ReactNode;
  triggerProps: Record<string, unknown>;
  contentClassName?: string;
  element: React.ReactElement;
  useAutoSwitch?: (props: Record<string, unknown>) => void;
  autoSwitchProps: Record<string, unknown>;
};

const getTabMeta = (children: React.ReactNode): SidebarTabMeta[] => {
  const tabs: SidebarTabMeta[] = [];
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;
    const type = child.type as unknown as Record<string, unknown>;
    if (typeof type.__sidebarTabId === 'string') {
      tabs.push({
        id: type.__sidebarTabId,
        order: typeof type.__sidebarTabOrder === 'number' ? type.__sidebarTabOrder : 0,
        renderTrigger: type.__renderTrigger as (props: Record<string, unknown>) => React.ReactNode,
        triggerProps: (child.props as Record<string, unknown> | undefined) ?? {},
        contentClassName: type.__contentClassName as string | undefined,
        useAutoSwitch: type.__useAutoSwitch as
          | ((props: Record<string, unknown>) => void)
          | undefined,
        autoSwitchProps: (child.props as Record<string, unknown> | undefined) ?? {},
        element: child,
      });
    }
  });
  return tabs.sort((a, b) => a.order - b.order);
};

const AutoSwitchEffect = ({
  useAutoSwitch,
  autoSwitchProps,
}: {
  useAutoSwitch: (props: Record<string, unknown>) => void;
  autoSwitchProps: Record<string, unknown>;
}) => {
  useAutoSwitch(autoSwitchProps);
  return null;
};

const SidebarAutoSwitchEffects = ({ tabs }: { tabs: SidebarTabMeta[] }) => {
  return (
    <>
      {tabs.map((tab) =>
        tab.useAutoSwitch !== undefined ? (
          <AutoSwitchEffect
            key={tab.id}
            autoSwitchProps={tab.autoSwitchProps}
            useAutoSwitch={tab.useAutoSwitch}
          />
        ) : null,
      )}
    </>
  );
};

const SidebarCore = ({ children }: { children: React.ReactNode }) => {
  const { currentTab, setTab } = useSidebar();

  const sortedTabs = useMemo(() => getTabMeta(children), [children]);

  if (sortedTabs.length === 0) {
    return <div className="flex h-full w-full flex-col gap-2 py-4">{children}</div>;
  }

  return (
    <div className="flex h-full w-full flex-col gap-2 py-4">
      <SidebarAutoSwitchEffects tabs={sortedTabs} />
      <Tabs
        className="h-full w-full"
        value={currentTab}
        onValueChange={(e) => {
          setTab(e);
        }}
      >
        <div className="w-full px-4">
          <TabsList
            className="grid w-full"
            style={{ gridTemplateColumns: `repeat(${sortedTabs.length}, 1fr)` }}
          >
            {sortedTabs.map((tab) => (
              <TabsTrigger key={tab.id} value={tab.id}>
                {tab.renderTrigger(tab.triggerProps)}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        {sortedTabs.map((tab) => (
          <TabsContent key={tab.id} className={tab.contentClassName} value={tab.id}>
            {tab.element}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
};

export const FlowEditorSidebar = ({ children }: { children: React.ReactNode }) => {
  const tabs = useMemo(() => getTabMeta(children), [children]);
  const defaultTab = tabs[0]?.id ?? '';

  return (
    <div className="h-full w-80 shrink-0 overflow-hidden border-l">
      <SidebarProvider defaultTab={defaultTab}>
        <SidebarCore>{children}</SidebarCore>
      </SidebarProvider>
    </div>
  );
};
