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
  const defaultProps = {
    selectedRunId: undefined,
    runPollingEnabled: false,
    setRunId: vi.fn(),
    getRuns: vi.fn(),
    getRunDetails: vi.fn(),
    getNodeRunDetails: vi.fn(),
    getTraceResult: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockUseFlow.mockReturnValue({
      workflowRuns: undefined,
    });
  });

  it('shows empty state when no runs are available', () => {
    render(<SidebarRunsTab {...defaultProps} />);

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
    });

    render(<SidebarRunsTab {...defaultProps} setRunId={setRunId} />);

    fireEvent.click(screen.getByRole('button'));
    expect(setRunId).toHaveBeenCalledWith('run-1');
    expect(screen.getByText(FunctionRunStatus.Running)).toBeInTheDocument();
  });
});
