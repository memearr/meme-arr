// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useTrim } from "./useTrim.js";

const setup = (mediaDuration = 60_000) =>
  renderHook(() => useTrim({ initialStart: 1000, initialEnd: 4000, mediaDuration }));

describe("useTrim", () => {
  it("starts where it is told to", () => {
    const { result } = setup();
    expect(result.current.start).toBe(1000);
    expect(result.current.end).toBe(4000);
  });

  it("sets both points, rounded, with trim", () => {
    const { result } = setup();
    act(() => result.current.trim(2000.4, 5000.6, true, "end"));
    expect(result.current.start).toBe(2000);
    expect(result.current.end).toBe(5001);
  });

  it("keeps the points inside the media", () => {
    const { result } = setup(10_000);
    act(() => result.current.trim(2000, 99_000, true, "end"));
    expect(result.current.end).toBeLessThanOrEqual(10_000);
    expect(result.current.start).toBe(2000);
  });

  it("sets a point as it is with setStart and setEnd", () => {
    const { result } = setup();
    act(() => {
      result.current.setStart(7);
      result.current.setEnd(8);
    });
    expect(result.current.start).toBe(7);
    expect(result.current.end).toBe(8);
  });
});
