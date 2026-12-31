import { afterEach, describe, expect, it, vi } from 'vitest';
import { isUpdate } from '../../src/platform/pwa';

const worker = (state: ServiceWorkerState) => ({ state }) as ServiceWorker;

describe('isUpdate', () => {
  it('is false for the first install, before and after it takes control', () => {
    const first = worker('installed');
    expect(isUpdate({ active: null }, first)).toBe(false);
    expect(isUpdate({ active: first }, first)).toBe(false);
  });

  it('is true once a new version is ready behind the active one', () => {
    const active = worker('activated');
    expect(isUpdate({ active }, worker('installing'))).toBe(false);
    expect(isUpdate({ active }, worker('installed'))).toBe(true);
  });
});

describe('applyUpdate', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  /** The app is open on one version, with the next one downloaded and waiting. */
  async function withUpdate() {
    const next = Object.assign(new EventTarget(), { state: 'installed', postMessage: vi.fn() });
    const reg = Object.assign(new EventTarget(), { active: worker('activated'), waiting: next, installing: null });
    const container = Object.assign(new EventTarget(), { register: async () => reg });
    const reload = vi.fn();
    vi.stubEnv('PROD', true);
    vi.stubGlobal('navigator', { serviceWorker: container });
    vi.stubGlobal('document', new EventTarget());
    vi.stubGlobal('window', { location: { reload } });
    vi.resetModules();
    const { applyUpdate, registerServiceWorker } = await import('../../src/platform/pwa');
    registerServiceWorker();
    await new Promise((r) => setTimeout(r));
    const switchVersion = () => {
      next.state = 'activated';
      container.dispatchEvent(new Event('controllerchange'));
    };
    return { applyUpdate, next, reload, switchVersion };
  }

  it('switches version on tap, then reloads once', async () => {
    const { applyUpdate, next, reload, switchVersion } = await withUpdate();
    applyUpdate();
    expect(next.postMessage).toHaveBeenCalledExactlyOnceWith('skipWaiting');
    expect(reload).not.toHaveBeenCalled();
    switchVersion();
    switchVersion();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('never reloads by itself when another tab switched version; a tap then loads it, once', async () => {
    const { applyUpdate, next, reload, switchVersion } = await withUpdate();
    switchVersion();
    expect(reload).not.toHaveBeenCalled();
    applyUpdate();
    expect(next.postMessage).not.toHaveBeenCalled();
    switchVersion();
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
