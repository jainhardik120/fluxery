import { useMDXComponents as getThemeComponents } from 'nextra-theme-docs';

import type { MDXComponents } from 'nextra/mdx-components';

export const useMDXComponents = (components: MDXComponents = {}): MDXComponents => {
  return getThemeComponents(components);
};
