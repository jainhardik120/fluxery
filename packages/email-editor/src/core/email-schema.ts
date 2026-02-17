import {
  EMAIL_CONTAINER_TYPES,
  EMAIL_NODE_TYPES,
  type EmailComponentDefinition,
  type EmailContainerType,
  type EmailNodeType,
} from '../types';

const layoutDefinitions: readonly EmailComponentDefinition[] = [
  {
    type: 'section',
    label: 'Section',
    description: 'A top-level wrapper for grouping rows and content blocks.',
    category: 'layout',
    defaultParent: 'root',
  },
  {
    type: 'row',
    label: 'Row',
    description: 'A horizontal layout strip that can hold columns.',
    category: 'layout',
    defaultParent: 'section',
  },
  {
    type: 'column',
    label: 'Column',
    description: 'A column container that supports nested rows and content.',
    category: 'layout',
    defaultParent: 'row',
  },
] as const;

const contentDefinitions: readonly EmailComponentDefinition[] = [
  {
    type: 'text',
    label: 'Text',
    description: 'Plain text content block.',
    category: 'content',
    defaultParent: 'column',
  },
  {
    type: 'image',
    label: 'Image',
    description: 'An image block with optional link.',
    category: 'content',
    defaultParent: 'column',
  },
  {
    type: 'button',
    label: 'Button',
    description: 'A call-to-action button with link.',
    category: 'content',
    defaultParent: 'column',
  },
  {
    type: 'divider',
    label: 'Divider',
    description: 'Horizontal divider line.',
    category: 'content',
    defaultParent: 'column',
  },
  {
    type: 'spacer',
    label: 'Spacer',
    description: 'Vertical spacing block.',
    category: 'content',
    defaultParent: 'column',
  },
] as const;

export const EMAIL_COMPONENT_DEFINITIONS = [...layoutDefinitions, ...contentDefinitions] as const;

export const ALLOWED_CHILDREN: Readonly<Record<EmailContainerType, readonly EmailNodeType[]>> = {
  root: ['section', 'row', 'column', 'text', 'image', 'button', 'divider', 'spacer'],
  section: ['row', 'column', 'text', 'image', 'button', 'divider', 'spacer'],
  row: ['column'],
  column: ['section', 'row', 'column', 'text', 'image', 'button', 'divider', 'spacer'],
};

const NODE_TYPE_SET = new Set<string>(EMAIL_NODE_TYPES);
const CONTAINER_TYPE_SET = new Set<string>(EMAIL_CONTAINER_TYPES);

export const isEmailNodeType = (value: string): value is EmailNodeType => {
  return NODE_TYPE_SET.has(value);
};

export const isEmailContainerType = (value: string): value is EmailContainerType => {
  return CONTAINER_TYPE_SET.has(value);
};

export const canAcceptChild = (
  parentType: EmailContainerType,
  childType: EmailNodeType,
): boolean => {
  const allowed = ALLOWED_CHILDREN[parentType];
  return allowed.includes(childType);
};

export const getComponentDefinition = (
  type: EmailNodeType,
): EmailComponentDefinition | undefined => {
  return EMAIL_COMPONENT_DEFINITIONS.find((definition) => definition.type === type);
};

export const groupComponentDefinitions = (): {
  layout: EmailComponentDefinition[];
  content: EmailComponentDefinition[];
} => {
  const layout: EmailComponentDefinition[] = [];
  const content: EmailComponentDefinition[] = [];

  for (const definition of EMAIL_COMPONENT_DEFINITIONS) {
    if (definition.category === 'layout') {
      layout.push(definition);
    } else {
      content.push(definition);
    }
  }

  return {
    layout,
    content,
  };
};
