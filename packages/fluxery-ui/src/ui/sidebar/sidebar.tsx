import { Children, useMemo } from 'react';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@fluxery/design-system/components/tabs';

import { useFluxerySidebar, SidebarProvider } from './sidebar-context';
import {
  getFluxerySidebarTabDefinition,
  isFluxerySidebarTabComponentElement,
  isFluxerySidebarTabElement,
} from './sidebar-tab';

type SidebarTabMeta = {
  /** Unique tab identifier. */
  id: string;
  /** Sort order (lower values appear first). */
  order: number;
  /** Content rendered as the tab trigger label. */
  label: React.ReactNode;
  /** CSS class applied to the tab content container. */
  contentClassName?: string;
  /** The tab's content element. */
  element: React.ReactNode;
  /** Optional controller element for auto-select behavior. */
  autoSelectController?: React.ReactNode;
};

const SidebarTabAutoSelectController = <Props extends object>({
  props,
  useAutoSelect,
}: {
  props: Props;
  useAutoSelect: (props: Props) => void;
}) => {
  useAutoSelect(props);
  return null;
};

const getTabMeta = (children: React.ReactNode): SidebarTabMeta[] => {
  const tabs: SidebarTabMeta[] = [];
  Children.forEach(children, (child) => {
    if (isFluxerySidebarTabElement(child)) {
      tabs.push({
        id: child.props.id,
        order: child.props.order ?? 0,
        label: child.props.label,
        contentClassName: child.props.contentClassName,
        element: child.props.children,
      });
      return;
    }

    if (isFluxerySidebarTabComponentElement(child)) {
      const definition = getFluxerySidebarTabDefinition(child);
      tabs.push({
        id: definition.id,
        order: definition.order,
        label: definition.renderLabel(child.props),
        contentClassName: definition.contentClassName,
        element: child,
        autoSelectController:
          definition.useAutoSelect === undefined ? undefined : (
            <SidebarTabAutoSelectController
              key={`${definition.id}-auto-select`}
              props={child.props}
              useAutoSelect={definition.useAutoSelect}
            />
          ),
      });
    }
  });
  return tabs.sort((a, b) => a.order - b.order);
};

const SidebarCore = ({ children }: { children: React.ReactNode }) => {
  const { currentTab, setTab } = useFluxerySidebar();

  const sortedTabs = useMemo(() => getTabMeta(children), [children]);

  if (sortedTabs.length === 0) {
    return <div className="flex h-full w-full flex-col gap-2 py-4">{children}</div>;
  }

  return (
    <div className="flex h-full w-full flex-col gap-2 py-4">
      {sortedTabs.map((tab) => tab.autoSelectController ?? null)}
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
                {tab.label}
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

/**
 * Sidebar panel for the Fluxery editor.
 *
 * Renders a fixed-width sidebar with tabbed navigation. Accepts `FluxerySidebarTab`
 * elements or components created via `createFluxerySidebarTab` as children.
 * Tabs are automatically sorted by `order` and the first tab is selected by default.
 *
 * @example
 * ```tsx
 * <FluxerySidebar>
 *   <SidebarNodesTab />
 *   <SidebarInfoTab />
 * </FluxerySidebar>
 * ```
 */
export const FluxerySidebar = ({ children }: { children: React.ReactNode }) => {
  const tabs = useMemo(() => getTabMeta(children), [children]);
  const defaultTab = tabs[0]?.id ?? '';
  const availableTabs = tabs.map((tab) => tab.id);

  return (
    <div className="h-full w-80 shrink-0 overflow-hidden border-l">
      <SidebarProvider
        key={availableTabs.join('|')}
        availableTabs={availableTabs}
        defaultTab={defaultTab}
      >
        <SidebarCore>{children}</SidebarCore>
      </SidebarProvider>
    </div>
  );
};
