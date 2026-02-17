'use client';

import { useCallback, useEffect, useState } from 'react';

import {
  createDefaultEmailDocument,
  parseEmailDocument,
  serializeEmailDocument,
  type EmailDocument,
} from '@hardik-jain/email-editor';
import { EmailEditor, EmailEditorProvider } from '@hardik-jain/email-editor/ui';
import { Button } from '@hardik-jain/ui/components/button';
import { toast } from 'sonner';

import { HeaderPortal } from '@/components/header-portal';
import { useHeaderTextStore } from '@/hooks/use-header-store';

import '@hardik-jain/email-editor/styles.css';

const STORAGE_KEY = 'email-editor-playground-document';

const getInitialDocument = (): EmailDocument => {
  const defaultDocument = createDefaultEmailDocument();

  if (typeof window === 'undefined') {
    return defaultDocument;
  }

  try {
    const rawStoredDocument = localStorage.getItem(STORAGE_KEY);

    if (rawStoredDocument === null) {
      return defaultDocument;
    }

    return parseEmailDocument(rawStoredDocument);
  } catch {
    return defaultDocument;
  }
};

const EmailEditorClientComponent = () => {
  const [document, setDocument] = useState<EmailDocument>(getInitialDocument);
  const setHeaderText = useHeaderTextStore((state) => state.setText);

  useEffect(() => {
    setHeaderText({
      primaryText: 'Email Editor Playground',
      primarySubText: 'Drag-and-drop React Email builder',
      secondaryText: 'Auto-saves locally',
      backNavigation: '/',
    });
  }, [setHeaderText]);

  const handleDocumentChange = useCallback((nextDocument: EmailDocument) => {
    setDocument(nextDocument);

    try {
      const serializedDocument = serializeEmailDocument(nextDocument);
      localStorage.setItem(STORAGE_KEY, serializedDocument);
    } catch {
      // Ignore storage failures (private mode/quota) and keep editor usable.
    }
  }, []);

  return (
    <div className="h-full w-full">
      <HeaderPortal>
        <Button
          variant="outline"
          onClick={() => {
            const resetDocument = createDefaultEmailDocument();
            setDocument(resetDocument);
            localStorage.removeItem(STORAGE_KEY);
            toast.success('Email document reset.');
          }}
        >
          Reset Email
        </Button>
      </HeaderPortal>

      <EmailEditorProvider initialDocument={document} onDocumentChange={handleDocumentChange}>
        <div className="h-full w-full overflow-hidden">
          <EmailEditor />
        </div>
      </EmailEditorProvider>
    </div>
  );
};

export default EmailEditorClientComponent;
