import { useEffect, useState } from 'preact/hooks';

export interface Toast {
  id: number;
  message: string;
  tone: 'info' | 'error';
}

let current: Toast | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let seq = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function toast(message: string, tone: Toast['tone'] = 'info', ms = tone === 'error' ? 6000 : 2800): void {
  clearTimeout(timer);
  current = { id: ++seq, message, tone };
  timer = setTimeout(() => {
    current = null;
    emit();
  }, ms);
  emit();
}

export function useToast(): Toast | null {
  const [, setN] = useState(0);
  useEffect(() => {
    const l = () => setN((n) => n + 1);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  return current;
}
