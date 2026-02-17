import { useEffect, useMemo, useState } from 'react';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@hardik-jain/ui/components/tabs';

import { serializeEmailDocument } from '../core';
import { renderEmailDocumentToHtml } from '../render/react-email-renderer';

import { useEmailEditor } from './email-editor-context';

const PREVIEW_TAB = 'preview';
const HTML_TAB = 'html';
const JSON_TAB = 'json';

export const EmailEditorPreviewPanel = () => {
  const { document } = useEmailEditor();
  const [activeTab, setActiveTab] = useState(PREVIEW_TAB);
  const [html, setHtml] = useState('');
  const [isRendering, setIsRendering] = useState(false);
  const [renderError, setRenderError] = useState<string | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;

    const runRender = async () => {
      setIsRendering(true);
      setRenderError(undefined);

      try {
        const renderedHtml = await renderEmailDocumentToHtml(document);

        if (!cancelled) {
          setHtml(renderedHtml);
        }
      } catch (error) {
        if (!cancelled) {
          setRenderError((error as Error).message);
          setHtml('');
        }
      } finally {
        if (!cancelled) {
          setIsRendering(false);
        }
      }
    };

    void runRender();

    return () => {
      cancelled = true;
    };
  }, [document]);

  const serializedDocument = useMemo(() => {
    return serializeEmailDocument(document);
  }, [document]);

  return (
    <section className="email-editor-preview">
      <header className="email-editor-preview__header">
        <p className="email-editor-preview__eyebrow">Preview</p>
        <h3 className="email-editor-preview__title">Rendered Email</h3>
        <p className="email-editor-preview__subtitle">Updated {document.updatedAt}</p>
      </header>

      <Tabs className="email-editor-preview__tabs" onValueChange={setActiveTab} value={activeTab}>
        <TabsList className="email-editor-preview__tabs-list" variant="line">
          <TabsTrigger value={PREVIEW_TAB}>Preview</TabsTrigger>
          <TabsTrigger value={HTML_TAB}>HTML</TabsTrigger>
          <TabsTrigger value={JSON_TAB}>JSON</TabsTrigger>
        </TabsList>

        <TabsContent className="email-editor-preview__tab-content" value={PREVIEW_TAB}>
          {renderError !== undefined ? (
            <p className="email-editor-preview__error" role="alert">
              Render failed: {renderError}
            </p>
          ) : null}
          <div className="email-editor-preview__frame-wrap">
            <iframe
              className="email-editor-preview__iframe"
              data-testid="email-preview-iframe"
              sandbox="allow-same-origin"
              srcDoc={html}
              title="Email preview"
            />
          </div>
          {isRendering ? (
            <p className="email-editor-preview__status">Rendering preview...</p>
          ) : null}
        </TabsContent>

        <TabsContent className="email-editor-preview__tab-content" value={HTML_TAB}>
          <pre className="email-editor-preview__code" data-testid="email-html-output">
            {html}
          </pre>
        </TabsContent>

        <TabsContent className="email-editor-preview__tab-content" value={JSON_TAB}>
          <pre className="email-editor-preview__code" data-testid="email-json-output">
            {serializedDocument}
          </pre>
        </TabsContent>
      </Tabs>
    </section>
  );
};
