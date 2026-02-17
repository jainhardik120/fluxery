export const EMAIL_NODE_TYPES = [
  'section',
  'row',
  'column',
  'text',
  'image',
  'button',
  'divider',
  'spacer',
] as const;

export type EmailNodeType = (typeof EMAIL_NODE_TYPES)[number];

export const EMAIL_CONTAINER_TYPES = ['root', 'section', 'row', 'column'] as const;

export type EmailContainerType = (typeof EMAIL_CONTAINER_TYPES)[number];

export type EmailStyleValue = string | number;

export type EmailStyle = Record<string, EmailStyleValue | undefined>;

export interface EmailRootNodeProps {
  width: number;
  backgroundColor: string;
  fontFamily: string;
}

export interface EmailSectionNodeProps {}

export interface EmailRowNodeProps {}

export interface EmailColumnNodeProps {}

export interface EmailTextNodeProps {
  content: string;
}

export interface EmailImageNodeProps {
  src: string;
  alt: string;
  href?: string;
  width?: string;
  height?: string;
}

export interface EmailButtonNodeProps {
  label: string;
  href: string;
}

export interface EmailDividerNodeProps {}

export interface EmailSpacerNodeProps {
  height: number;
}

export interface EmailNodePropsByType {
  section: EmailSectionNodeProps;
  row: EmailRowNodeProps;
  column: EmailColumnNodeProps;
  text: EmailTextNodeProps;
  image: EmailImageNodeProps;
  button: EmailButtonNodeProps;
  divider: EmailDividerNodeProps;
  spacer: EmailSpacerNodeProps;
}

interface EmailNodeBase<TType extends EmailNodeType> {
  id: string;
  type: TType;
  props: EmailNodePropsByType[TType];
  style: EmailStyle;
  children: EmailNode[];
}

export type EmailNode = {
  [TType in EmailNodeType]: EmailNodeBase<TType>;
}[EmailNodeType];

export interface EmailRootNode {
  id: string;
  type: 'root';
  props: EmailRootNodeProps;
  style: EmailStyle;
  children: EmailNode[];
}

export interface EmailDocument {
  version: 1;
  subject: string;
  previewText: string;
  updatedAt: string;
  root: EmailRootNode;
}

export type EmailEditorTheme = 'light' | 'dark' | 'system';

export interface EmailComponentDefinition {
  type: EmailNodeType;
  label: string;
  description: string;
  category: 'layout' | 'content';
  defaultParent: EmailContainerType;
}

export interface EmailDocumentMutationResult {
  document: EmailDocument;
  changed: boolean;
  focusedNodeId?: string;
  error?: string;
}

export type EmailDragItem =
  | {
      source: 'palette';
      nodeType: EmailNodeType;
    }
  | {
      source: 'canvas';
      nodeId: string;
    };
