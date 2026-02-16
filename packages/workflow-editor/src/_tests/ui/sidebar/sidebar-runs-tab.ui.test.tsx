// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { FunctionRunStatus } from '../../../inngest-graphql/graphql';
import { SidebarRunsTab } from '../../../ui/sidebar/runs/sidebar-runs-tab';

const mockUseFlow = vi.fn();
vi.mock('../../../ui/flow-context', () => ({
  useFlow: () => mockUseFlow() as unknown,
}));

describe('SidebarRunsTab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseFlow.mockReturnValue({
      workflowRuns: undefined,
      setRunId: vi.fn(),
    });
  });

  it('shows empty state when no runs are available', () => {
    render(<SidebarRunsTab />);

    expect(screen.getByText('No workflow runs yet')).toBeInTheDocument();
  });

  it('renders runs and selects a run on click', () => {
    const setRunId = vi.fn();
    mockUseFlow.mockReturnValue({
      workflowRuns: [
        {
          id: 'run-1',
          status: FunctionRunStatus.Running,
          queuedAt: new Date('2026-02-16T10:00:00.000Z'),
          startedAt: new Date('2026-02-16T10:00:01.000Z'),
          endedAt: null,
        },
      ],
      setRunId,
    });

    render(<SidebarRunsTab />);

    fireEvent.click(screen.getByRole('button'));
    expect(setRunId).toHaveBeenCalledWith('run-1');
    expect(screen.getByText(FunctionRunStatus.Running)).toBeInTheDocument();
  });
});
