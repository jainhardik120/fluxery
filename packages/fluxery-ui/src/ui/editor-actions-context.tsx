'use client';

import { createContext, useContext } from 'react';

import type { FluxeryEditingApi } from './flow-types';

type EditorActionsContextValue = {
  editing?: FluxeryEditingApi | null;
};

const EditorActionsContext = createContext<EditorActionsContextValue | null>(null);

export const FluxeryEditorActionsProvider = ({
  children,
  value,
}: {
  children: React.ReactNode;
  value: EditorActionsContextValue;
}) => {
  return <EditorActionsContext.Provider value={value}>{children}</EditorActionsContext.Provider>;
};

export const useFluxeryEditorActions = () => {
  return useContext(EditorActionsContext);
};
