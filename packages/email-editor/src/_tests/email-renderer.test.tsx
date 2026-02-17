import { describe, expect, it } from 'vitest';

import {
  createDefaultEmailDocument,
  flattenDocumentNodes,
  renderEmailDocumentToHtml,
  updateNodeInDocument,
} from '../index';

describe('react-email renderer', () => {
  it('renders html from the email document tree', async () => {
    const document = createDefaultEmailDocument();

    const textNode = flattenDocumentNodes(document).find((node) => node.type === 'text');

    if (textNode === undefined) {
      throw new Error('Expected a starter text node in the default document.');
    }

    const updateResult = updateNodeInDocument(document, textNode.id, (node) => {
      if (node.type === 'text') {
        node.props.content = 'Shipping update inside your inbox.';
      }
    });

    const html = await renderEmailDocumentToHtml(updateResult.document);

    expect(html).toContain('Shipping update inside your inbox.');
    expect(html).toContain('Get Started');
    expect(html).toContain('<html');
  });
});
