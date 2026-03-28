// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { DraggableNode } from '../../../ui/sidebar/nodes/draggable-node';

describe('DraggableNode', () => {
  it('calls onTypeSelect and sets drag effect on drag start', () => {
    const onTypeSelect = vi.fn();

    render(
      <DraggableNode
        description="Adds two numbers"
        displayName="Add"
        type="add"
        onTypeSelect={onTypeSelect}
      />,
    );

    const trigger = screen.getByRole('button');
    const dataTransfer = { effectAllowed: '' } as unknown as DataTransfer;
    fireEvent.dragStart(trigger, { dataTransfer });

    expect(onTypeSelect).toHaveBeenCalledWith('add');
    expect(dataTransfer.effectAllowed).toBe('move');
  });
});
