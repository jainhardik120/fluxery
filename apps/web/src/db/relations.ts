import { defineRelations } from 'drizzle-orm';

import { user } from './auth-schema';
import { flowExtraData, flows } from './schema';

export const relations = defineRelations({ user, flows, flowExtraData }, (r) => ({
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
