import { useSyncExternalStore } from 'react';
import { loadProgress, saveProgress, type Progress } from './store';
import { parseHash, type Route } from './logic';

let progress: Progress = loadProgress();
const subs = new Set<() => void>();
export const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const getProgress = () => progress;
export function updateProgress(fn: (p: Progress) => Progress): void {
  progress = fn(progress);
  saveProgress(progress);
  subs.forEach((s) => s());
}
export const useProgress = (): Progress => useSyncExternalStore(subscribe, getProgress);

const hashSubscribe = (f: () => void) => { window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); };
export const useRoute = (): Route => {
  const h = useSyncExternalStore(hashSubscribe, () => window.location.hash);
  return parseHash(h);
};
