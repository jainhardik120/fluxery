import { importPage, generateStaticParamsFor } from 'nextra/pages';

import { useMDXComponents as getMDXComponents } from '@/mdx-components';

import type { Metadata } from 'next';
import type { MDXWrapper } from 'nextra';

type PageProps = {
  params: Promise<{ mdxPath?: string[] }>;
};

export const generateStaticParams = generateStaticParamsFor('mdxPath');

const fallbackWrapper: MDXWrapper = ({ children }) => {
  return <>{children}</>;
};

const Wrapper = getMDXComponents().wrapper ?? fallbackWrapper;

export const generateMetadata = async ({ params }: Readonly<PageProps>): Promise<Metadata> => {
  const resolvedParams = await params;
  const { metadata } = await importPage(resolvedParams.mdxPath);
  return metadata;
};

const Page = async ({ params }: Readonly<PageProps>) => {
  const resolvedParams = await params;
  const result = await importPage(resolvedParams.mdxPath);
  const { default: MDXContent, metadata, sourceCode, toc } = result;

  return (
    <Wrapper metadata={metadata} sourceCode={sourceCode} toc={toc}>
      <MDXContent params={resolvedParams} />
    </Wrapper>
  );
};

export default Page;
