// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { Edge } from '../../../types';

import { NodeInputsSection } from '../../../ui/sidebar/info/node-inputs-section';

describe('NodeInputsSection', () => {
  it('renders connected inputs and allows deleting the matching edge', () => {
    const onDeleteEdge = vi.fn();
    const edges: Edge[] = [
      {
        id: 'edge-1',
        source: 'source-node',
        sourceHandle: 'result',
        target: 'target-node',
        targetHandle: 'input',
      },
    ];

    render(
      <NodeInputsSection
        inputsViaEdges={[['input', { type: 'number' }]]}
        selectedNode="target-node"
        selectedNodeEdges={edges}
        onDeleteEdge={onDeleteEdge}
      />,
    );

    expect(screen.getByText('input')).toBeInTheDocument();
    expect(screen.getByText('Connected from: source-node')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button'));
    expect(onDeleteEdge).toHaveBeenCalledWith('edge-1');
  });

  it('renders empty state when no edges are connected', () => {
    render(
      <NodeInputsSection
        inputsViaEdges={[]}
        selectedNode="target-node"
        selectedNodeEdges={[]}
        onDeleteEdge={vi.fn()}
      />,
    );

    expect(screen.getByText('No connected inputs')).toBeInTheDocument();
  });
});
