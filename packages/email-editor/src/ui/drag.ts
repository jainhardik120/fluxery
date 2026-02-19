import type { EmailDragItem } from '../types';

const EMAIL_EDITOR_DRAG_MIME = 'application/x-hardik-email-editor-item';

export const setDragData = (dataTransfer: DataTransfer, payload: EmailDragItem): void => {
  dataTransfer.effectAllowed = 'move';
  dataTransfer.setData(EMAIL_EDITOR_DRAG_MIME, JSON.stringify(payload));
};
