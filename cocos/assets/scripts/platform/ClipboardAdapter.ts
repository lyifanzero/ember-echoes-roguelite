export interface ClipboardPort {
  copy(text: string): Promise<boolean>;
}

interface RuntimeClipboard {
  writeText?(text: string): Promise<void>;
}

interface RuntimeDocument {
  body?: { appendChild(node: unknown): void; removeChild(node: unknown): void };
  createElement?(tagName: string): {
    value: string;
    style: { position: string; left: string; top: string };
    setAttribute(name: string, value: string): void;
    select(): void;
  };
  execCommand?(command: string): boolean;
}

/** Browser-first adapter with a legacy fallback. Native targets fail safely. */
export class RuntimeClipboardAdapter implements ClipboardPort {
  public async copy(text: string): Promise<boolean> {
    if (!text) return false;
    const runtime = globalThis as unknown as {
      navigator?: { clipboard?: RuntimeClipboard };
      document?: RuntimeDocument;
    };
    try {
      if (runtime.navigator?.clipboard?.writeText) {
        await runtime.navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // Permission denial can still succeed through the synchronous fallback.
    }
    const document = runtime.document;
    if (!document?.body || !document.createElement || !document.execCommand) return false;
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    textarea.style.top = '0';
    try {
      document.body.appendChild(textarea);
      textarea.select();
      return document.execCommand('copy');
    } catch {
      return false;
    } finally {
      try {
        document.body.removeChild(textarea);
      } catch {
        // The node may never have been attached.
      }
    }
  }
}
