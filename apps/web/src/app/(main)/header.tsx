'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';

import { cn } from '@fluxery/design-system/lib/utils';
import { ArrowLeft } from 'lucide-react';

import { HeaderPortalTarget } from '@/components/header-portal';
import { ThemeToggle } from '@/components/theme-toggle';
import { useHeaderTextStore } from '@/hooks/use-header-store';

const UserButton = dynamic(() => import('./user-button'), { ssr: false });

const Header = () => {
  const state = useHeaderTextStore();
  return (
    <div className="bg-background sticky top-0 z-9 flex h-16 shrink-0 items-center gap-2 border-b px-4 sm:justify-between">
      <div className="hidden items-center gap-4 sm:flex">
        <Link
          className="flex items-center gap-2 p-2"
          href={state.backNavigation.length > 0 ? state.backNavigation : '/'}
        >
          {state.backNavigation !== '' ? <ArrowLeft className="mr-2 size-4" /> : null}
          <div className="flex flex-col">
            <h1 className="text-xl">{state.primaryText}</h1>
            <h2 className="text-xs">{state.primarySubText}</h2>
          </div>
        </Link>
      </div>
      <div className="flex w-full items-center gap-2 sm:w-auto">
        <p
          className={cn(
            'text-muted-foreground text-sm',
            state.secondaryText.toLowerCase().includes('error') ? 'text-destructive' : '',
          )}
        >
          {state.secondaryText}
        </p>
        <HeaderPortalTarget />
        <ThemeToggle />
        <UserButton />
      </div>
    </div>
  );
};

export default Header;
