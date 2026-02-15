import type React from 'react';

import { HeaderPortalProvider } from '@/components/header-portal';

import Header from '../header';

const Layout = ({ children }: { children: React.ReactNode }) => {
  return (
    <HeaderPortalProvider>
      <div className="flex h-screen w-full flex-col">
        <Header />
        <div className="h-full w-full overflow-auto">{children}</div>
      </div>
    </HeaderPortalProvider>
  );
};

export default Layout;
