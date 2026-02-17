import type React from 'react';

import {
  Body,
  Button,
  Column,
  Container,
  Head,
  Hr,
  Html,
  Img,
  Link,
  Preview,
  Row,
  Section,
  Text,
  render,
} from '@react-email/components';

import type { EmailDocument, EmailNode, EmailStyle, EmailStyleValue } from '../types';

const toCssValue = (value: EmailStyleValue): string | number => {
  if (typeof value === 'number') {
    return `${value}px`;
  }

  return value;
};

const toReactStyle = (style: EmailStyle): React.CSSProperties => {
  const nextStyle: Record<string, string | number> = {};

  for (const [styleKey, styleValue] of Object.entries(style)) {
    if (styleValue !== undefined) {
      nextStyle[styleKey] = toCssValue(styleValue);
    }
  }

  return nextStyle;
};

const mergeStyle = (
  baseStyle: EmailStyle,
  extraStyle: Record<string, string | number>,
): React.CSSProperties => {
  return toReactStyle({
    ...baseStyle,
    ...extraStyle,
  });
};

const renderChildren = (children: readonly EmailNode[]): React.ReactNode => {
  return children.map((child) => renderEmailNode(child));
};

const renderEmailNode = (node: EmailNode): React.ReactElement => {
  switch (node.type) {
    case 'section': {
      return (
        <Section key={node.id} style={toReactStyle(node.style)}>
          {renderChildren(node.children)}
        </Section>
      );
    }
    case 'row': {
      return (
        <Row key={node.id} style={toReactStyle(node.style)}>
          {renderChildren(node.children)}
        </Row>
      );
    }
    case 'column': {
      return (
        <Column key={node.id} style={toReactStyle(node.style)}>
          {renderChildren(node.children)}
        </Column>
      );
    }
    case 'text': {
      return (
        <Text key={node.id} style={toReactStyle(node.style)}>
          {node.props.content}
        </Text>
      );
    }
    case 'image': {
      const image = (
        <Img
          alt={node.props.alt}
          height={node.props.height}
          key={node.id}
          src={node.props.src}
          style={toReactStyle(node.style)}
          width={node.props.width}
        />
      );

      if (node.props.href !== undefined && node.props.href.trim() !== '') {
        return (
          <Link href={node.props.href} key={node.id}>
            {image}
          </Link>
        );
      }

      return image;
    }
    case 'button': {
      return (
        <Button href={node.props.href} key={node.id} style={toReactStyle(node.style)}>
          {node.props.label}
        </Button>
      );
    }
    case 'divider': {
      return <Hr key={node.id} style={toReactStyle(node.style)} />;
    }
    case 'spacer': {
      const height = `${node.props.height}px`;
      const spacerStyle = mergeStyle(node.style, {
        height,
        lineHeight: height,
      });

      return (
        <Section key={node.id} style={spacerStyle}>
          <Text style={{ margin: 0, fontSize: '1px', lineHeight: height }}> </Text>
        </Section>
      );
    }
    default: {
      const exhaustiveCheck: never = node;
      throw new Error(`Unsupported email node type: ${String(exhaustiveCheck)}`);
    }
  }
};

const getRootContainerStyle = (document: EmailDocument): React.CSSProperties => {
  return mergeStyle(document.root.style, {
    width: `${document.root.props.width}px`,
    margin: '0 auto',
  });
};

const getBodyStyle = (document: EmailDocument): React.CSSProperties => {
  return {
    margin: 0,
    padding: '24px 12px',
    backgroundColor: document.root.props.backgroundColor,
    fontFamily: document.root.props.fontFamily,
  };
};

export const renderEmailDocumentElement = (document: EmailDocument): React.ReactElement => {
  return (
    <Html lang="en">
      <Head />
      <Preview>{document.previewText}</Preview>
      <Body style={getBodyStyle(document)}>
        <Container style={getRootContainerStyle(document)}>
          {renderChildren(document.root.children)}
        </Container>
      </Body>
    </Html>
  );
};

export const renderEmailDocumentToHtml = async (document: EmailDocument): Promise<string> => {
  return render(renderEmailDocumentElement(document));
};
