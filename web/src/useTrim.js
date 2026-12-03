import { useState } from "react";
import { clampTrim } from "./timecode.js";

/**
 * The clip's In and Out points.
 *
 * `trim(s, e, commit, moved)` sets them. `moved` is the edge the caller changed, which decides which one gives
 * way if they collide. (`commit` marks the end of a drag for callers; undo is the editor's own history, which
 * gathers a drag's changes into one step by itself.) `setStart`/`setEnd` set a point as it is.
 */
export function useTrim({ initialStart, initialEnd, mediaDuration }) {
  const [start, setStart] = useState(initialStart);
  const [end, setEnd] = useState(initialEnd);

  function trim(s, e, _commit = true, moved = "end") {
    const t = clampTrim(Math.round(s), Math.round(e), mediaDuration || 0, moved);
    setStart(t.start);
    setEnd(t.end);
  }

  return { start, end, setStart, setEnd, trim };
}
