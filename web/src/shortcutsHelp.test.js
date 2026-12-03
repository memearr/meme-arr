import { describe, expect, it } from "vitest";
import { SHORTCUTS } from "./ShortcutsHelp.jsx";

describe("the shortcuts list", () => {
  const all = SHORTCUTS.flatMap((g) => g.items);

  it("gives every shortcut keys and a line saying what it does", () => {
    for (const it of all) {
      expect(it.keys.length).toBeGreaterThan(0);
      expect(it.does.length).toBeGreaterThan(3);
    }
  });

  it("lists no key combination twice", () => {
    const combos = all.map((i) => i.keys.join("+"));
    expect(new Set(combos).size).toBe(combos.length);
  });
});
