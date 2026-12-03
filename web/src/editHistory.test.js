// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  COALESCE_MS,
  EMPTY_HISTORY,
  HISTORY_LIMIT,
  recordStep,
  sameSnapshot,
  stepBack,
  stepForward,
  useEditHistory,
} from "./editHistory.js";

const at = (start, end) => ({ start, end });

describe("the history of steps", () => {
  it("records a change as one step and clears what could be redone", () => {
    const h = recordStep({ past: [], future: [at(9, 99)] }, at(0, 5000));
    expect(h.past).toEqual([at(0, 5000)]);
    expect(h.future).toEqual([]);
  });

  it("keeps only the most recent steps", () => {
    let h = EMPTY_HISTORY;
    for (let i = 0; i < HISTORY_LIMIT + 20; i++) h = recordStep(h, at(i, i + 10));
    expect(h.past).toHaveLength(HISTORY_LIMIT);
    expect(h.past[h.past.length - 1]).toEqual(at(HISTORY_LIMIT + 19, HISTORY_LIMIT + 29));
  });

  it("steps back to what was there and keeps the present one to redo", () => {
    const r = stepBack(recordStep(EMPTY_HISTORY, at(0, 5000)), at(1000, 4000));
    expect(r.to).toEqual(at(0, 5000));
    expect(r.history.past).toEqual([]);
    expect(r.history.future).toEqual([at(1000, 4000)]);
  });

  it("steps forward again", () => {
    const back = stepBack(recordStep(EMPTY_HISTORY, at(0, 5000)), at(1000, 4000));
    const fwd = stepForward(back.history, at(0, 5000));
    expect(fwd.to).toEqual(at(1000, 4000));
    expect(fwd.history.past).toEqual([at(0, 5000)]);
    expect(fwd.history.future).toEqual([]);
  });

  it("has nothing to undo or redo on a fresh history", () => {
    expect(stepBack(EMPTY_HISTORY, at(0, 1))).toBeNull();
    expect(stepForward(EMPTY_HISTORY, at(0, 1))).toBeNull();
  });

  it("compares snapshots by their values", () => {
    const list = [1];
    expect(sameSnapshot({ a: 1, l: list }, { a: 1, l: list })).toBe(true);
    expect(sameSnapshot({ a: 1, l: list }, { a: 1, l: [1] })).toBe(false);
    expect(sameSnapshot({ a: 1 }, { a: 1, b: 2 })).toBe(false);
    const s = { a: 1 };
    expect(sameSnapshot(s, s)).toBe(true);
  });
});

describe("undo and redo of everything in the editor", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  function setup(first = { a: 1 }, enabled = true) {
    // Like the editor: applying a snapshot makes the next one the same values.
    let view;
    const apply = vi.fn((s) => view.rerender({ snap: s, on: true }));
    view = renderHook(({ snap, on }) => useEditHistory(snap, apply, on), {
      initialProps: { snap: first, on: enabled },
    });
    const change = (snap, on = true) => view.rerender({ snap, on });
    const wait = (ms) => act(() => vi.advanceTimersByTime(ms));
    return { ...view, apply, change, wait };
  }

  it("starts with nothing to undo or redo", () => {
    const { result } = setup();
    expect(result.current.canUndo).toBe(false);
    expect(result.current.canRedo).toBe(false);
  });

  it("undoes and redoes a change", () => {
    const { result, apply, change } = setup();
    change({ a: 2 });
    expect(result.current.canUndo).toBe(true);
    act(() => result.current.undo());
    expect(apply).toHaveBeenLastCalledWith({ a: 1 });
    expect(result.current.canUndo).toBe(false);
    expect(result.current.canRedo).toBe(true);
    act(() => result.current.redo());
    expect(apply).toHaveBeenLastCalledWith({ a: 2 });
  });

  it("makes one step of changes that come close together", () => {
    const { result, apply, change, wait } = setup();
    change({ a: 2 });
    wait(COALESCE_MS - 100);
    change({ a: 3 });
    wait(COALESCE_MS - 100);
    change({ a: 4 });
    act(() => result.current.undo());
    expect(apply).toHaveBeenLastCalledWith({ a: 1 });
    expect(result.current.canUndo).toBe(false);
  });

  it("makes a new step of a change after a pause", () => {
    const { result, apply, change, wait } = setup();
    change({ a: 2 });
    wait(COALESCE_MS + 50);
    change({ a: 3 });
    act(() => result.current.undo());
    expect(apply).toHaveBeenLastCalledWith({ a: 2 });
    expect(result.current.canUndo).toBe(true);
  });

  it("forgets what could be redone when something new is changed", () => {
    const { result, change, wait } = setup();
    change({ a: 2 });
    wait(COALESCE_MS + 50);
    act(() => result.current.undo());
    expect(result.current.canRedo).toBe(true);
    wait(COALESCE_MS + 50);
    change({ a: 9 });
    expect(result.current.canRedo).toBe(false);
  });

  it("does nothing to undo or redo with nothing in the history", () => {
    const { result, apply } = setup();
    act(() => result.current.undo());
    act(() => result.current.redo());
    expect(apply).not.toHaveBeenCalled();
  });

  it("does not count a snapshot that holds the same values", () => {
    const { result, change } = setup({ a: 1 });
    change({ a: 1 });
    expect(result.current.canUndo).toBe(false);
  });

  it("records nothing, and forgets what it had, while it is not enabled", () => {
    const { result, change, wait } = setup({ a: 1 }, false);
    change({ a: 2 }, false);
    expect(result.current.canUndo).toBe(false);
    change({ a: 2 }, true);
    change({ a: 3 }, true);
    expect(result.current.canUndo).toBe(true);
    wait(COALESCE_MS + 50);
    change({ a: 4 }, false);
    expect(result.current.canUndo).toBe(false);
  });
});
