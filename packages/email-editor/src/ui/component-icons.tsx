import {
  Columns3,
  Image as ImageIcon,
  LayoutTemplate,
  RectangleHorizontal,
  Rows3,
  SeparatorHorizontal,
  Type,
  type LucideIcon,
  MoveVertical,
} from 'lucide-react';

import type { EmailNodeType } from '../types';

const iconByType: Readonly<Record<EmailNodeType, LucideIcon>> = {
  section: LayoutTemplate,
  row: Rows3,
  column: Columns3,
  text: Type,
  image: ImageIcon,
  button: RectangleHorizontal,
  divider: SeparatorHorizontal,
  spacer: MoveVertical,
};

export const getNodeIcon = (type: EmailNodeType): LucideIcon => {
  return iconByType[type];
};
