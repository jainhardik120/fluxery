import { defineRelations } from 'drizzle-orm';

import { user } from './auth-schema';
import { flows, flowTriggers } from './schema';

export const relations = defineRelations({ user, flows, flowTriggers }, (r) => ({
  user: {
    flows: r.many.flows({
      from: r.user.id,
      to: r.flows.userId,
    }),
  },
  flows: {
    user: r.one.user(),
  },
}));
