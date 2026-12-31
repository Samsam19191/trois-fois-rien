import { describe, expect, it } from 'vitest';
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
