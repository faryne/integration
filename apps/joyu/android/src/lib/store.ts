import { useSyncExternalStore } from "react";

/** 極簡的全域狀態：給設定、片單、導覽這類跨頁面的資料用 */
export function createStore<T>(initial: T) {
  let value = initial;
  const listeners = new Set<() => void>();
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  const set = (next: T) => {
    value = next;
    for (const listener of listeners) listener();
  };
  return {
    get: () => value,
    set,
    update: (change: (current: T) => T) => set(change(value)),
    use: () => useSyncExternalStore(subscribe, () => value),
  };
}

/** 會存進手機（localStorage）的全域狀態；onSaveError 在空間滿了等寫入失敗時呼叫 */
export function createSavedStore<T>(
  key: string,
  initial: T,
  onSaveError: () => void,
) {
  const store = createStore(readSaved(key, initial));
  const set = (next: T) => {
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // 沒存成功就不要改畫面，免得使用者以為存好了
      onSaveError();
      return;
    }
    store.set(next);
  };
  return {
    ...store,
    set,
    update: (change: (current: T) => T) => set(change(store.get())),
  };
}

function readSaved<T>(key: string, initial: T): T {
  try {
    const saved = localStorage.getItem(key);
    return saved ? { ...initial, ...JSON.parse(saved) } : initial;
  } catch {
    return initial;
  }
}
