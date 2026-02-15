import type React from 'react';

import { HeaderPortalProvider } from '@/components/header-portal';

import Header from '../header';

const Layout = ({ children }: { children: React.ReactNode }) => {
  return (
    <HeaderPortalProvider>
      <div className="relative flex w-full flex-col">
        <Header />
        <div className="flex flex-1 flex-col">
          {children}
        </div>
      </div>
    </HeaderPortalProvider>
  );
};

export default Layout;
