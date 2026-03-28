import { useEffect, useMemo } from 'react';

import { createDisplayName } from '@fluxery/core/utils';
import { Position, useNodeId, useUpdateNodeInternals } from '@xyflow/react';

import { LabeledHandle } from './labeled-handle';

export const InputOutputHandle = ({
  propName,
  title,
  type,
  ...rest
}: {
  propName: string;
  title?: string;
  type: 'input' | 'output';
  connectable?: boolean;
  tooltipContent?: React.ReactNode;
  tooltipEnabled?: boolean;
}) => {
  const readableTitle = useMemo(() => title ?? createDisplayName(propName), [propName, title]);
  const updateNodeInternals = useUpdateNodeInternals();
  const id = useNodeId();
  useEffect(() => {
    if (id !== null) {
      updateNodeInternals(id);
    }
  }, [rest.connectable, id, updateNodeInternals]);
  return (
    <LabeledHandle
      key={propName}
      id={propName}
      labelClassName="text-xs"
      position={type === 'input' ? Position.Left : Position.Right}
      title={readableTitle}
      type={type === 'input' ? 'target' : 'source'}
      {...rest}
    />
  );
};
