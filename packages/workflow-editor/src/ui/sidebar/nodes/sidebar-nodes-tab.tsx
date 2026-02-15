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

import { createDisplayName } from '../../../core/utils';
import { useFlow } from '../../flow-context';
import { nodes } from '../../nodes/node-renderer';

const fuzzyMatch = (text: string, search: string): boolean => {
  const searchLower = search.toLowerCase();
  const textLower = text.toLowerCase();
  if (textLower.includes(searchLower)) {
    return true;
  }
  let searchIndex = 0;
  for (let i = 0; i < textLower.length && searchIndex < searchLower.length; i++) {
    if (textLower[i] === searchLower[searchIndex]) {
      searchIndex++;
    }
  }
  return searchIndex === searchLower.length;
};

const DEBOUNCE_DELAY = 300;

export const SidebarNodesTab = ({ aiRoute }: { aiRoute: string }) => {
  const { nodeSchemas } = useFlow();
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

  const categorizedNodes = useMemo(() => {
    const categorizedNodes: Partial<
      Record<string, { type: string; displayName: string; description: string }[]>
    > = {};
    const nnodes = nodes(nodeSchemas);
    for (const node of nnodes) {
      const nSchema = nodeSchemas[node.type];
      if (nSchema === undefined) {
        continue;
      }
      const { category } = nSchema;
      categorizedNodes[category] ??= [];
      categorizedNodes[category].push(node);
    }
    return categorizedNodes;
  }, [nodeSchemas]);

  const { filteredNodes, totalResults } = useMemo(() => {
    if (debouncedSearch.trim() === '') {
      return { filteredNodes: categorizedNodes, totalResults: 0 };
    }

    const filtered: typeof categorizedNodes = {};
    let count = 0;

    for (const [category, nodes] of Object.entries(categorizedNodes)) {
      const matchedNodes = nodes?.filter((node) => {
        return (
          fuzzyMatch(node.displayName, debouncedSearch) ||
          fuzzyMatch(node.type, debouncedSearch) ||
          fuzzyMatch(node.description, debouncedSearch) ||
          fuzzyMatch(category, debouncedSearch)
        );
      });

      if (matchedNodes != null && matchedNodes.length > 0) {
        filtered[category] = matchedNodes;
        count += matchedNodes.length;
      }
    }

    return { filteredNodes: filtered, totalResults: count };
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
            {Object.entries(filteredNodes).map(([category, nodes]) => (
              <AccordionItem key={`${category}-${nodes?.length}`} value={category}>
                <AccordionTrigger>
                  <h3 className="text-sm font-semibold">{createDisplayName(category)}</h3>
                </AccordionTrigger>
                <AccordionContent>
                  <div className="space-y-2">
                    {nodes?.map((node) => (
                      <DraggableNode
                        key={node.type}
                        description={node.description}
                        displayName={node.displayName}
                        type={node.type}
                      />
                    ))}
                  </div>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </ScrollArea>
        <GenerateWithAIButton apiRoute={aiRoute} />
      </div>
    </TooltipProvider>
  );
};

SidebarNodesTab.__sidebarTabId = 'nodes';
SidebarNodesTab.__renderTrigger = () => 'Nodes';
SidebarNodesTab.__contentClassName = 'min-h-0 h-full';
