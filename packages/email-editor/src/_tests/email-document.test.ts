import { describe, expect, it } from 'vitest';

import {
  createDefaultEmailDocument,
  createDefaultEmailNode,
  findNodeById,
  flattenDocumentNodes,
  insertNodeInDocument,
  moveNodeInDocument,
  parseEmailDocument,
  removeNodeFromDocument,
  serializeEmailDocument,
} from '../core';

import type { EmailDocument, EmailNodeType } from '../types';

const findFirstNodeByType = (document: EmailDocument, type: EmailNodeType) => {
  return flattenDocumentNodes(document).find((node) => node.type === type);
};

const ensureNode = <TNode>(node: TNode | undefined, message: string): TNode => {
  if (node === undefined) {
    throw new Error(message);
  }

  return node;
};

describe('email-document core utilities', () => {
  it('creates a starter document', () => {
    const document = createDefaultEmailDocument();

    expect(document.root.children.length).toBeGreaterThan(0);
    expect(document.subject).toContain('campaign');
  });

  it('inserts nodes with nesting rules', () => {
    const document = createDefaultEmailDocument();
    const rowNode = createDefaultEmailNode('row');

    const insertedRowResult = insertNodeInDocument(document, document.root.id, rowNode);
    expect(insertedRowResult.changed).toBe(true);

    const invalidTextResult = insertNodeInDocument(
      insertedRowResult.document,
      rowNode.id,
      createDefaultEmailNode('text'),
    );

    expect(invalidTextResult.changed).toBe(false);
    expect(invalidTextResult.error).toContain('not allowed');

    const validColumnResult = insertNodeInDocument(
      insertedRowResult.document,
      rowNode.id,
      createDefaultEmailNode('column'),
    );

    expect(validColumnResult.changed).toBe(true);
    expect(findNodeById(validColumnResult.document, rowNode.id)?.children.length).toBe(1);
  });

  it('moves a row into a column for nested layout', () => {
    const document = createDefaultEmailDocument();
    const rowNode = createDefaultEmailNode('row');

    const addRowResult = insertNodeInDocument(document, document.root.id, rowNode);
    expect(addRowResult.changed).toBe(true);

    const targetColumn = ensureNode(
      findFirstNodeByType(addRowResult.document, 'column'),
      'Expected a target column for nesting.',
    );

    const moveResult = moveNodeInDocument(addRowResult.document, rowNode.id, targetColumn.id);
    expect(moveResult.changed).toBe(true);

    const movedRow = findNodeById(moveResult.document, rowNode.id);
    expect(movedRow).toBeDefined();

    const targetColumnAfterMove = findNodeById(moveResult.document, targetColumn.id);
    expect(targetColumnAfterMove?.children.some((child) => child.id === rowNode.id)).toBe(true);
  });

  it('prevents moving a node into its own descendant', () => {
    const document = createDefaultEmailDocument();
    const firstSection = ensureNode(
      findFirstNodeByType(document, 'section'),
      'Expected a section node.',
    );
    const firstColumn = ensureNode(
      findFirstNodeByType(document, 'column'),
      'Expected a column node.',
    );

    const result = moveNodeInDocument(document, firstSection.id, firstColumn.id);

    expect(result.changed).toBe(false);
    expect(result.error).toContain('descendants');
  });

  it('removes nodes and keeps parent focus', () => {
    const document = createDefaultEmailDocument();
    const textNode = ensureNode(findFirstNodeByType(document, 'text'), 'Expected a text node.');

    const result = removeNodeFromDocument(document, textNode.id);

    expect(result.changed).toBe(true);
    expect(result.focusedNodeId).toBeDefined();
    expect(findNodeById(result.document, textNode.id)).toBeUndefined();
  });

  it('serializes and parses document JSON', () => {
    const document = createDefaultEmailDocument();

    const serialized = serializeEmailDocument(document);
    const parsed = parseEmailDocument(serialized);

    expect(parsed).toEqual(document);
  });

  it('throws on invalid JSON payload', () => {
    expect(() => {
      parseEmailDocument('{"version":1}');
    }).toThrowError('Invalid email document JSON format.');
  });
});
