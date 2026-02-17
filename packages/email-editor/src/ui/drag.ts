import { isEmailNodeType } from '../core';

import type { EmailDragItem } from '../types';

export const EMAIL_EDITOR_DRAG_MIME = 'application/x-hardik-email-editor-item';

export const setDragData = (dataTransfer: DataTransfer, payload: EmailDragItem): void => {
  dataTransfer.effectAllowed = 'move';
  dataTransfer.setData(EMAIL_EDITOR_DRAG_MIME, JSON.stringify(payload));
};

const isEmailDragItem = (value: unknown): value is EmailDragItem => {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  if (!('source' in value) || typeof value.source !== 'string') {
    return false;
  }

  if (value.source === 'palette') {
    if (!('nodeType' in value) || typeof value.nodeType !== 'string') {
      return false;
    }

    return isEmailNodeType(value.nodeType);
  }

  if (value.source === 'canvas') {
    return 'nodeId' in value && typeof value.nodeId === 'string';
  }

  return false;
};

export const readDragData = (dataTransfer: DataTransfer): EmailDragItem | undefined => {
  const payload = dataTransfer.getData(EMAIL_EDITOR_DRAG_MIME);

  if (payload.trim() === '') {
    return undefined;
  }

  try {
    const parsed = JSON.parse(payload) as unknown;
    if (!isEmailDragItem(parsed)) {
      return undefined;
    }

    return parsed;
  } catch {
    return undefined;
  }
};
