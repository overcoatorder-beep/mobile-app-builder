// Where the playhead is, kept outside React state: the timeline moves it many times a second, and only the parts
// that show the time listen to it, so the rest of the editor is not drawn again on every move.
import { useCallback, useSyncExternalStore } from "react";

export interface Playhead {
  get(): number;
  set(seconds: number): void;
  subscribe(listener: () => void): () => void;
}

export function createPlayhead(initial: number): Playhead {
  let time = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => time,
    set(seconds) {
      if (seconds === time) return;
      time = seconds;
      for (const listener of listeners) listener();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/** Something read off the playhead. `select` returns a string, number or null, so a move that leaves it unchanged draws nothing. */
export function usePlayheadValue<T extends string | number | null>(playhead: Playhead, select: (seconds: number) => T): T {
  const read = useCallback(() => select(playhead.get()), [playhead, select]);
  return useSyncExternalStore(playhead.subscribe, read, read);
}
