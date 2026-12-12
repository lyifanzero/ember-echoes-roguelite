import { RuntimeClipboardAdapter } from '../assets/scripts/platform/ClipboardAdapter';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function main(): Promise<void> {
  const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const adapter = new RuntimeClipboardAdapter();
  let modernCopy = '';
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { clipboard: { writeText: async (text: string) => { modernCopy = text; } } },
  });
  Object.defineProperty(globalThis, 'document', { configurable: true, value: undefined });
  assert(await adapter.copy('replay-modern'), 'modern clipboard path should report success');
  assert(modernCopy === 'replay-modern', 'modern clipboard path should receive the exact report');

  let attached = false;
  let selected = false;
  let fallbackCopy = '';
  const textarea = {
    value: '',
    style: { position: '', left: '', top: '' },
    setAttribute: () => undefined,
    select: () => { selected = true; },
  };
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { clipboard: { writeText: async () => { throw new Error('permission denied'); } } },
  });
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: {
      body: {
        appendChild: () => { attached = true; },
        removeChild: () => { attached = false; },
      },
      createElement: () => textarea,
      execCommand: (command: string) => {
        fallbackCopy = command === 'copy' ? textarea.value : '';
        return command === 'copy';
      },
    },
  });
  assert(await adapter.copy('replay-fallback'), 'permission denial should use the legacy browser fallback');
  assert(fallbackCopy === 'replay-fallback' && selected && !attached, 'fallback should copy exact text and clean up its temporary node');

  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: undefined });
  Object.defineProperty(globalThis, 'document', { configurable: true, value: undefined });
  assert(!(await adapter.copy('replay-native')), 'platforms without clipboard or DOM support should fail safely');
  assert(!(await adapter.copy('')), 'empty diagnostics should never produce a clipboard write');

  restoreGlobal('navigator', originalNavigator);
  restoreGlobal('document', originalDocument);
  console.log('Cocos clipboard adapter test passed: modern, fallback and unavailable paths are explicit.');
}

function restoreGlobal(name: 'navigator' | 'document', descriptor: PropertyDescriptor | undefined): void {
  if (descriptor) Object.defineProperty(globalThis, name, descriptor);
  else Reflect.deleteProperty(globalThis, name);
}

void main();
