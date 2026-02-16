export type SidebarNodeDescriptor = {
  type: string;
  displayName: string;
  category: string;
  description: string;
};

export type CategorizedSidebarNodes = Partial<Record<string, SidebarNodeDescriptor[]>>;

export const fuzzyMatch = (text: string, search: string): boolean => {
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

export const categorizeSidebarNodes = (nodes: SidebarNodeDescriptor[]): CategorizedSidebarNodes => {
  const categorizedNodes: CategorizedSidebarNodes = {};
  for (const node of nodes) {
    const categoryNodes = categorizedNodes[node.category] ?? [];
    categoryNodes.push(node);
    categorizedNodes[node.category] = categoryNodes;
  }
  return categorizedNodes;
};

export const filterCategorizedSidebarNodes = (
  categorizedNodes: CategorizedSidebarNodes,
  search: string,
) => {
  if (search.trim() === '') {
    return { filteredNodes: categorizedNodes, totalResults: 0 };
  }

  const filtered: CategorizedSidebarNodes = {};
  let count = 0;

  for (const [category, nodes] of Object.entries(categorizedNodes)) {
    const matchedNodes = nodes?.filter((node) => {
      return (
        fuzzyMatch(node.displayName, search) ||
        fuzzyMatch(node.type, search) ||
        fuzzyMatch(node.description, search) ||
        fuzzyMatch(category, search)
      );
    });

    if (matchedNodes != null && matchedNodes.length > 0) {
      filtered[category] = matchedNodes;
      count += matchedNodes.length;
    }
  }

  return { filteredNodes: filtered, totalResults: count };
};
