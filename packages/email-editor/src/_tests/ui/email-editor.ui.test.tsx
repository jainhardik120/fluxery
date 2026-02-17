// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { EmailEditorProvider } from '../../ui/email-editor-context';
import { EmailEditor } from '../../ui/email-editor';

const createDataTransfer = (): DataTransfer => {
  return {
    clearData: vi.fn(),
    dropEffect: 'move',
    effectAllowed: 'all',
    files: [] as unknown as FileList,
    getData: vi.fn().mockReturnValue(''),
    items: [] as unknown as DataTransferItemList,
    setData: vi.fn(),
    setDragImage: vi.fn(),
    types: [],
  } as unknown as DataTransfer;
};

const dragAndDrop = (source: HTMLElement, target: HTMLElement): void => {
  const dataTransfer = createDataTransfer();

  fireEvent.dragStart(source, { dataTransfer });
  fireEvent.dragOver(target, { dataTransfer });
  fireEvent.drop(target, { dataTransfer });
  fireEvent.dragEnd(source, { dataTransfer });
};

const getRowNodes = (): HTMLElement[] => {
  return screen.queryAllByTestId(/^email-node-row-/);
};

const getColumnNodes = (): HTMLElement[] => {
  return screen.queryAllByTestId(/^email-node-column-/);
};

const getTextNodes = (): HTMLElement[] => {
  return screen.queryAllByTestId(/^email-node-text-/);
};

const ensureElement = <TElement extends HTMLElement>(
  element: TElement | undefined,
  message: string,
): TElement => {
  if (element === undefined) {
    throw new Error(message);
  }

  return element;
};

const ensureAttribute = (
  value: string | null,
  attributeName: string,
  ownerDescription: string,
): string => {
  if (value === null || value.trim() === '') {
    throw new Error(`Missing attribute "${attributeName}" on ${ownerDescription}.`);
  }

  return value;
};

describe('EmailEditor UI', () => {
  it('supports dragging blocks and nested layout composition', async () => {
    render(
      <EmailEditorProvider>
        <EmailEditor />
      </EmailEditorProvider>,
    );

    const rowPaletteItem = screen.getByTestId('palette-item-row');
    const rootDropzone = screen.getByTestId('email-drop-root');

    const initialRowCount = getRowNodes().length;
    dragAndDrop(rowPaletteItem, rootDropzone);

    expect(getRowNodes()).toHaveLength(initialRowCount + 1);

    const newestRowNode = ensureElement(getRowNodes().at(-1), 'Expected a row node after drop.');
    const newestRowNodeId = ensureAttribute(
      newestRowNode.getAttribute('data-node-id'),
      'data-node-id',
      'newest row node',
    );
    const rowDropzone = screen.getByTestId(`email-drop-row-${newestRowNodeId}`);

    const initialColumnCount = getColumnNodes().length;
    dragAndDrop(screen.getByTestId('palette-item-column'), rowDropzone);
    expect(getColumnNodes()).toHaveLength(initialColumnCount + 1);

    const newestColumnNode = ensureElement(
      getColumnNodes().at(-1),
      'Expected a column node after drop.',
    );
    const newestColumnNodeId = ensureAttribute(
      newestColumnNode.getAttribute('data-node-id'),
      'data-node-id',
      'newest column node',
    );
    const columnDropzone = screen.getByTestId(`email-drop-column-${newestColumnNodeId}`);

    const initialTextCount = getTextNodes().length;
    dragAndDrop(screen.getByTestId('palette-item-text'), columnDropzone);
    expect(getTextNodes()).toHaveLength(initialTextCount + 1);

    const updatedPreview = 'Campaign goes live this Friday at 09:00.';
    fireEvent.change(screen.getByLabelText('Preview Text'), {
      target: {
        value: updatedPreview,
      },
    });

    await waitFor(() => {
      const iframe = screen.getByTestId('email-preview-iframe');
      expect(iframe.getAttribute('srcdoc')).toContain(updatedPreview);
    });
  });
});
