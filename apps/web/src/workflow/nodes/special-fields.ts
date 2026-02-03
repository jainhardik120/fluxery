'use client';

export const specialFields = {
  example: {
    type: 'options',
    options: { key1: 'value1', key2: 'value2' },
  },
} as const satisfies Record<
  string,
  {
    type: 'options';
    options:
      | ((val: string) => { data: Record<string, string> | undefined })
      | Record<string, string>;
  }
>;

type SpecialField = keyof typeof specialFields;

declare module 'zod' {
  interface GlobalMeta {
    specialField?: SpecialField;
  }
}
