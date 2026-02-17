'use client';

import { useMemo } from 'react';

import { useEmailEditor } from './email-editor-context';
import { EmailEditorCanvas } from './canvas';
import { EmailEditorPaletteSidebar } from './palette-sidebar';
import { EmailEditorPreviewPanel } from './preview-panel';
import { EmailEditorPropertiesSidebar } from './properties-sidebar';

export const EmailEditorContainer = ({ children }: { children: React.ReactNode }) => {
  return <div className="email-editor-shell">{children}</div>;
};

export const EmailEditorMainPanel = () => {
  const { document } = useEmailEditor();

  const statusText = useMemo(() => {
    return `Subject: ${document.subject}`;
  }, [document.subject]);

  return (
    <main className="email-editor-main">
      <header className="email-editor-main__header">
        <div>
          <p className="email-editor-main__eyebrow">Drag + Drop Email Builder</p>
          <h1 className="email-editor-main__title">Design and Preview</h1>
        </div>
        <p className="email-editor-main__status">{statusText}</p>
      </header>

      <div className="email-editor-main__content">
        <EmailEditorCanvas />
        <EmailEditorPreviewPanel />
      </div>
    </main>
  );
};

export const EmailEditor = () => {
  return (
    <EmailEditorContainer>
      <EmailEditorPaletteSidebar />
      <EmailEditorMainPanel />
      <EmailEditorPropertiesSidebar />
    </EmailEditorContainer>
  );
};
