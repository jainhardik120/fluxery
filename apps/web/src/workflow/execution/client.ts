import { Inngest } from 'inngest';

import { env } from '@/lib/env';

export const inngest = new Inngest({
  id: `flow-editor${env.NODE_ENV === 'development' ? '-dev' : ''}`,
});
