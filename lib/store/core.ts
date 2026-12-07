"use client";
/**
 * Minimal external store (no dependencies). Components subscribe with a selector and
 * re-render only when the selected value changes (Object.is).
 *
 * Selectors must return existing references or primitives — never build new objects or
 * arrays inside a selector (derive those with useMemo in the component instead).
 */
import { useSyncExternalStore } from "react";

type Listener = () => void;

export interface Store<T> {
  get(): T;
  set(partial: Partial<T> | ((state: T) => Partial<T>)): void;
  subscribe(listener: Listener): () => void;
}

export function createStore<T extends object>(initial: T): Store<T> {
  let state = initial;
  const listeners = new Set<Listener>();
  return {
    get: () => state,
    set(partial) {
      const next = typeof partial === "function" ? partial(state) : partial;
      state = { ...state, ...next };
      listeners.forEach((l) => l());
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export function useStoreSelector<T, S>(store: Store<T>, selector: (state: T) => S, serverSelector?: (state: T) => S): S {
  return useSyncExternalStore(
    store.subscribe,
    () => selector(store.get()),
    () => (serverSelector ?? selector)(store.get()),
  );
}
