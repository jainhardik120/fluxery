'use client';

import { create } from 'zustand';

export type HeaderState = {
  primaryText: string;
  primarySubText: string;
  secondaryText: string;
  backNavigation: string;
  setText: (text: {
    primaryText: string;
    primarySubText: string;
    secondaryText: string;
    backNavigation: string;
  }) => void;
};

export const useHeaderTextStore = create<HeaderState>((set) => ({
  primaryText: '',
  primarySubText: '',
  secondaryText: '',
  backNavigation: '',
  setText: (text): void => {
    set(text);
  },
}));
