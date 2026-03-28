const SIDEBAR_TAB_DEFINITION = Symbol('fluxery.sidebar-tab-definition');

type FluxerySidebarTabProps = {
  id: string;
  label: React.ReactNode;
  order?: number;
  contentClassName?: string;
  children: React.ReactNode;
};

type FluxerySidebarTabDefinition<Props> = {
  id: string;
  order: number;
  contentClassName?: string;
  renderLabel: (props: Props) => React.ReactNode;
  useAutoSelect?: (props: Props) => void;
};

export type FluxerySidebarTabComponent<Props> = React.ComponentType<Props> & {
  [SIDEBAR_TAB_DEFINITION]: FluxerySidebarTabDefinition<Props>;
};

export const FluxerySidebarTab = (_props: FluxerySidebarTabProps) => null;

FluxerySidebarTab.displayName = 'FluxerySidebarTab';

export type FluxerySidebarTabElement = React.ReactElement<FluxerySidebarTabProps>;

export const createFluxerySidebarTab = <Props extends object>({
  id,
  label,
  order = 0,
  contentClassName,
  render,
  useAutoSelect,
}: {
  id: string;
  label: React.ReactNode | ((props: Props) => React.ReactNode);
  order?: number;
  contentClassName?: string;
  render: (props: Props) => React.ReactNode;
  useAutoSelect?: (props: Props) => void;
}): FluxerySidebarTabComponent<Props> => {
  const SidebarTabComponent: FluxerySidebarTabComponent<Props> = (props: Props) => render(props);
  const definition: FluxerySidebarTabDefinition<Props> = {
    id,
    order,
    contentClassName,
    renderLabel: (props: Props) => (typeof label === 'function' ? label(props) : label),
    useAutoSelect,
  };

  SidebarTabComponent.displayName = `FluxerySidebarTab(${id})`;
  SidebarTabComponent[SIDEBAR_TAB_DEFINITION] = definition;

  return SidebarTabComponent;
};

export const isFluxerySidebarTabElement = (
  child: React.ReactNode,
): child is FluxerySidebarTabElement =>
  typeof child === 'object' &&
  child !== null &&
  'type' in child &&
  child.type === FluxerySidebarTab;

export const isFluxerySidebarTabComponentElement = <Props extends object>(
  child: React.ReactNode,
): child is React.ReactElement<Props, FluxerySidebarTabComponent<Props>> =>
  typeof child === 'object' &&
  child !== null &&
  'type' in child &&
  typeof child.type === 'function' &&
  SIDEBAR_TAB_DEFINITION in child.type;

export const getFluxerySidebarTabDefinition = <Props extends object>(
  child: React.ReactElement<Props, FluxerySidebarTabComponent<Props>>,
) => child.type[SIDEBAR_TAB_DEFINITION];
