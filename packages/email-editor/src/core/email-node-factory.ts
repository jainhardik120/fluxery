import {
  type EmailDocument,
  type EmailNode,
  type EmailNodePropsByType,
  type EmailNodeType,
  type EmailStyle,
} from '../types';

const DEFAULT_ROOT_WIDTH = 600;
const DEFAULT_SPACER_HEIGHT = 24;

const createFallbackId = (): string => {
  return `fallback_${Math.random().toString(36).slice(2, 10)}`;
};

export const createNodeId = (prefix = 'node'): string => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }

  return `${prefix}_${createFallbackId()}`;
};

const defaultStyles: Readonly<Record<EmailNodeType, EmailStyle>> = {
  section: {
    padding: '24px 24px',
    backgroundColor: '#ffffff',
  },
  row: {
    width: '100%',
  },
  column: {
    padding: '0px 8px',
  },
  text: {
    margin: '0 0 12px',
    color: '#121212',
    fontSize: '16px',
    lineHeight: '24px',
  },
  image: {
    width: '100%',
    margin: '0 0 12px',
    borderRadius: '8px',
  },
  button: {
    backgroundColor: '#ff6a3d',
    color: '#ffffff',
    borderRadius: '999px',
    fontSize: '14px',
    fontWeight: '700',
    textDecoration: 'none',
    padding: '12px 18px',
    display: 'inline-block',
  },
  divider: {
    borderColor: '#dfdfdf',
    margin: '20px 0',
  },
  spacer: {
    height: `${DEFAULT_SPACER_HEIGHT}px`,
    lineHeight: `${DEFAULT_SPACER_HEIGHT}px`,
  },
};

const cloneStyle = (style: EmailStyle): EmailStyle => {
  return {
    ...style,
  };
};

const createDefaultProps = <TType extends EmailNodeType>(
  type: TType,
): EmailNodePropsByType[TType] => {
  switch (type) {
    case 'section': {
      return {} as EmailNodePropsByType[TType];
    }
    case 'row': {
      return {} as EmailNodePropsByType[TType];
    }
    case 'column': {
      return {} as EmailNodePropsByType[TType];
    }
    case 'text': {
      return {
        content: 'Write a bold announcement that people actually want to read.',
      } as EmailNodePropsByType[TType];
    }
    case 'image': {
      return {
        src: 'https://placehold.co/600x280/111827/f9fafb?text=Campaign+Image',
        alt: 'Campaign visual',
      } as EmailNodePropsByType[TType];
    }
    case 'button': {
      return {
        label: 'Get Started',
        href: 'https://example.com',
      } as EmailNodePropsByType[TType];
    }
    case 'divider': {
      return {} as EmailNodePropsByType[TType];
    }
    case 'spacer': {
      return {
        height: DEFAULT_SPACER_HEIGHT,
      } as EmailNodePropsByType[TType];
    }
    default: {
      const exhaustiveCheck: never = type;
      throw new Error(`Unsupported node type: ${String(exhaustiveCheck)}`);
    }
  }
};

export const createDefaultEmailNode = (type: EmailNodeType): EmailNode => {
  return {
    id: createNodeId(type),
    type,
    props: createDefaultProps(type),
    style: cloneStyle(defaultStyles[type]),
    children: [],
  } as EmailNode;
};

const createStarterContent = (): EmailNode[] => {
  const section = createDefaultEmailNode('section');
  const row = createDefaultEmailNode('row');
  const column = createDefaultEmailNode('column');
  const text = createDefaultEmailNode('text');
  const button = createDefaultEmailNode('button');

  column.children.push(text, button);
  row.children.push(column);
  section.children.push(row);

  return [section];
};

const nowIso = (): string => {
  return new Date().toISOString();
};

export const createDefaultEmailDocument = (): EmailDocument => {
  return {
    version: 1,
    subject: 'Your next big campaign starts now',
    previewText: 'Tap in for the update and claim your early access perks.',
    updatedAt: nowIso(),
    root: {
      id: createNodeId('root'),
      type: 'root',
      props: {
        width: DEFAULT_ROOT_WIDTH,
        backgroundColor: '#f4f7fb',
        fontFamily: "'Space Grotesk', 'Avenir Next', 'Segoe UI', sans-serif",
      },
      style: {
        backgroundColor: '#ffffff',
        borderRadius: '20px',
        boxShadow: '0 24px 56px -30px rgba(17,24,39,0.58)',
      },
      children: createStarterContent(),
    },
  };
};

export const withUpdatedAt = (document: EmailDocument): EmailDocument => {
  return {
    ...document,
    updatedAt: nowIso(),
  };
};
