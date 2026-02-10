import { type Inngest } from 'inngest';

import type { NodeSchemas } from '../types';
import type { z } from 'zod';

type EventData<
  S extends NodeSchemas | undefined = undefined,
  K extends keyof NonNullable<S> | undefined = undefined,
  E extends string | undefined = undefined,
> = S extends NodeSchemas
  ? K extends keyof S
    ? E extends string
      ? S[K]['events'] extends Record<string, infer Ev>
        ? E extends keyof S[K]['events']
          ? z.output<(Ev & { data: z.ZodType })['data']>
          : unknown
        : unknown
      : unknown
    : unknown
  : unknown;

export const sendEvent = async <
  S extends NodeSchemas | undefined = undefined,
  K extends (S extends NodeSchemas ? keyof S : undefined) | undefined = undefined,
  E extends
    | (S extends NodeSchemas
        ? K extends keyof S
          ? S[K]['events'] extends Record<string, unknown>
            ? string & keyof S[K]['events']
            : string
          : string
        : string)
    | undefined = undefined,
>(
  client: Inngest<{
    id: string;
  }>,
  eventName: string,
  data: EventData<S, K, E>,
) => {
  const eventData = await client.send({
    name: eventName,
    data: data,
  });
  return eventData.ids[0];
};
