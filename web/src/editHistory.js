import { useEffect, useRef, useState } from "react";

/** How many steps undo remembers. */
export const HISTORY_LIMIT = 100;

/** Changes this close together (a drag, a slider, typing) are one undo step. */
export const COALESCE_MS = 600;

export const EMPTY_HISTORY = { past: [], future: [] };

/** True when two snapshots hold the very same values (each key compared by identity). */
export function sameSnapshot(a, b) {
  if (a === b) return true;
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) return false;
  return keys.every((k) => Object.is(a[k], b[k]));
}

/** The history after a change that started from `before`: one more step to undo, nothing to redo. */
export function recordStep(history, before) {
  return { past: [...history.past, before].slice(-HISTORY_LIMIT), future: [] };
}

/** One step back from `current`: `{ history, to }`, or null when there is nothing to undo. */
export function stepBack(history, current) {
  if (history.past.length === 0) return null;
  const to = history.past[history.past.length - 1];
  return { to, history: { past: history.past.slice(0, -1), future: [current, ...history.future] } };
}

/** One step forward from `current`: `{ history, to }`, or null when there is nothing to redo. */
export function stepForward(history, current) {
  if (history.future.length === 0) return null;
  const to = history.future[0];
  return { to, history: { past: [...history.past, current], future: history.future.slice(1) } };
}

/**
 * Undo and redo for everything the editor changes.
 *
 * `snapshot` is a plain object of the values worth undoing (its values should only change identity when they
 * change); `apply(snapshot)` puts a whole snapshot back. A change starts an undo step holding what was there
 * before; further changes within {@link COALESCE_MS} of each other stay part of that step. While `enabled` is
 * false (the editor is still choosing its starting window) nothing is recorded and the history stays empty.
 */
export function useEditHistory(snapshot, apply, enabled = true) {
  const [history, setHistory] = useState(EMPTY_HISTORY);
  const known = useRef(snapshot); // the latest snapshot the history has accounted for
  const open = useRef(false); // a step is being gathered
  const timer = useRef(null);
  const latest = useRef(snapshot);
  latest.current = snapshot;

  const settle = () => {
    clearTimeout(timer.current);
    open.current = false;
  };

  useEffect(() => {
    if (!enabled) {
      settle();
      known.current = snapshot;
      setHistory((h) => (h.past.length || h.future.length ? EMPTY_HISTORY : h));
      return;
    }
    if (sameSnapshot(snapshot, known.current)) return;
    if (!open.current) {
      open.current = true;
      const before = known.current;
      setHistory((h) => recordStep(h, before));
    }
    known.current = snapshot;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      open.current = false;
    }, COALESCE_MS);
  });
  useEffect(() => () => clearTimeout(timer.current), []);

  function go(step) {
    const r = step(history, latest.current);
    if (!r) return;
    settle();
    known.current = r.to;
    setHistory(r.history);
    apply(r.to);
  }

  return {
    undo: () => go(stepBack),
    redo: () => go(stepForward),
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
  };
}
