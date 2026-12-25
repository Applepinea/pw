/**
 * Lightweight event bus matching PLAN.md section 5.3.
 * @typedef {(detail?: any) => void} BusHandler
 * @typedef {{
 *   on: (type: string, fn: BusHandler) => () => void,
 *   once: (type: string, fn: BusHandler) => () => void,
 *   off: (type: string, fn: BusHandler) => void,
 *   emit: (type: string, detail?: any) => void,
 *   clear: () => void,
 * }} EventBus
 */

/** @returns {EventBus} */
export function createBus() {
  /** @type {Map<string, Set<BusHandler>>} */
  const listeners = new Map();

  function on(type, fn) {
    let set = listeners.get(type);
    if (!set) {
      set = new Set();
      listeners.set(type, set);
    }
    set.add(fn);
    return () => off(type, fn);
  }

  function off(type, fn) {
    const set = listeners.get(type);
    if (!set) return;
    set.delete(fn);
    if (set.size === 0) listeners.delete(type);
  }

  function once(type, fn) {
    const wrapped = (detail) => {
      off(type, wrapped);
      fn(detail);
    };
    return on(type, wrapped);
  }

  function emit(type, detail) {
    const set = listeners.get(type);
    if (!set || set.size === 0) return;
    for (const fn of Array.from(set)) {
      try {
        fn(detail);
      } catch (err) {
        console.error(`[bus] handler error for "${type}":`, err);
      }
    }
  }

  function clear() {
    listeners.clear();
  }

  return { on, once, off, emit, clear };
}
