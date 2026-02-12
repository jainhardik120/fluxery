'use client';

import { useEffect, useState } from 'react';

import { useCookies } from 'next-client-cookies';
import { useTheme } from 'next-themes';

import { THEME_COOKIE } from '@/types';

const ThemeSetter = () => {
  const cookies = useCookies();
  const { theme, resolvedTheme } = useTheme();

  useEffect(() => {
    const currentTheme = resolvedTheme ?? theme ?? 'system';
    const existingCookie = cookies.get(THEME_COOKIE);

    if (existingCookie !== currentTheme) {
      cookies.set(THEME_COOKIE, currentTheme, { expires: 365, path: '/' });
    }
  }, [theme, resolvedTheme, cookies]);

  return null;
};

export const useThemeFromCookie = () => {
  const cookieStore = useCookies();
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
  }, []);
  if (!mounted) {
    return (cookieStore.get(THEME_COOKIE) ?? 'system') as 'light' | 'dark' | 'system';
  }
  return (resolvedTheme ?? 'system') as 'light' | 'dark' | 'system';
};

export default ThemeSetter;
