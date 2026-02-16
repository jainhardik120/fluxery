import { useEffect, useMemo, useRef, useState } from 'react';

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@hardik-jain/ui/components/accordion';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from '@hardik-jain/ui/components/input-group';
import { ScrollArea } from '@hardik-jain/ui/components/scroll-area';
import { TooltipProvider } from '@hardik-jain/ui/components/tooltip';
import { Search } from 'lucide-react';

import GenerateWithAIButton from './ai/generate-with-ai-button';
import { DraggableNode } from './draggable-node';
import {
  categorizeSidebarNodes,
  filterCategorizedSidebarNodes,
  type CategorizedSidebarNodes,
} from './sidebar-nodes-tab-utils';

import { createDisplayName } from '../../../core/utils';
import { useFlow } from '../../flow-context';
import { nodes } from '../../nodes/node-renderer';

const DEBOUNCE_DELAY = 300;

const SidebarNodesTabView = ({
  aiRoute,
  categorizedNodes,
  onTypeSelect,
  addNode,
  onConnect,
  nodeSchemas,
  nodeHandlers,
}: {
  aiRoute: string;
  categorizedNodes: CategorizedSidebarNodes;
  onTypeSelect: (type: string) => void;
  addNode: (params: {
    type: string;
    position: { x: number; y: number };
    data: { configuration?: Record<string, unknown> | undefined | null };
  }) => string;
  onConnect: ReturnType<typeof useFlow>['flow']['onConnect'];
  nodeSchemas: ReturnType<typeof useFlow>['nodeSchemas'];
  nodeHandlers: ReturnType<typeof useFlow>['nodeHandlers'];
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [accordionValue, setAccordionValue] = useState<string[]>([]);
  const savedAccordionStateRef = useRef<string[] | undefined>(undefined);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, DEBOUNCE_DELAY);

    return () => {
      clearTimeout(timer);
    };
  }, [searchQuery]);

  const { filteredNodes, totalResults } = useMemo(() => {
    return filterCategorizedSidebarNodes(categorizedNodes, debouncedSearch);
  }, [categorizedNodes, debouncedSearch]);

  useEffect(() => {
    const isSearching = debouncedSearch.trim().length > 0;

    if (isSearching) {
      savedAccordionStateRef.current ??= accordionValue;
      setAccordionValue(Object.keys(filteredNodes));
    } else {
      setAccordionValue(savedAccordionStateRef.current ?? []);
      savedAccordionStateRef.current = undefined;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch, filteredNodes]);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value);
  };

  return (
    <TooltipProvider>
      <div className="flex h-full w-full flex-1 shrink-0 flex-col gap-4 px-4 pt-4">
        <InputGroup className="max-w-xs">
          <InputGroupInput
            placeholder="Search..."
            value={searchQuery}
            onChange={handleSearchChange}
          />
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
          {debouncedSearch.trim() !== '' && (
            <InputGroupAddon align="inline-end">
              {totalResults} {totalResults === 1 ? 'result' : 'results'}
            </InputGroupAddon>
          )}
        </InputGroup>
        <ScrollArea className="h-full min-h-0 flex-1">
          <Accordion
            className="w-full"
            type="multiple"
            value={accordionValue}
            onValueChange={setAccordionValue}
          >
            {Object.entries(filteredNodes).map(([category, categoryNodes]) => (
              <AccordionItem key={`${category}-${categoryNodes?.length}`} value={category}>
                <AccordionTrigger>
                  <h3 className="text-sm font-semibold">{createDisplayName(category)}</h3>
                </AccordionTrigger>
                <AccordionContent>
                  <div className="space-y-2">
                    {categoryNodes?.map((node) => (
                      <DraggableNode
                        key={node.type}
                        description={node.description}
                        displayName={node.displayName}
                        type={node.type}
                        onTypeSelect={onTypeSelect}
                      />
                    ))}
                  </div>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </ScrollArea>
        <GenerateWithAIButton
          addNode={addNode}
          apiRoute={aiRoute}
          nodeHandlers={nodeHandlers}
          nodeSchemas={nodeSchemas}
          onConnect={onConnect}
        />
      </div>
    </TooltipProvider>
  );
};

export const SidebarNodesTab = ({ aiRoute }: { aiRoute: string }) => {
  const {
    nodeSchemas,
    nodeHandlers,
    setType,
    addNode,
    flow: { onConnect },
  } = useFlow();

  const categorizedNodes = useMemo(() => {
    return categorizeSidebarNodes(nodes(nodeSchemas, nodeHandlers));
  }, [nodeHandlers, nodeSchemas]);

  return (
    <SidebarNodesTabView
      addNode={addNode}
      aiRoute={aiRoute}
      categorizedNodes={categorizedNodes}
      nodeHandlers={nodeHandlers}
      nodeSchemas={nodeSchemas}
      onConnect={onConnect}
      onTypeSelect={setType}
    />
  );
};

SidebarNodesTab.__sidebarTabId = 'nodes';
SidebarNodesTab.__renderTrigger = () => 'Nodes';
SidebarNodesTab.__contentClassName = 'min-h-0 h-full';
