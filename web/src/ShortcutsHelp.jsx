/** Every keyboard shortcut of the editor, in the groups the help shows them in. */
export const SHORTCUTS = [
  {
    group: "Playing and trimming",
    items: [
      { keys: ["Space"], does: "Play or pause" },
      { keys: ["I"], does: "Set the In point to the playhead" },
      { keys: ["O"], does: "Set the Out point to the playhead" },
      { keys: [",", "."], does: "Step back or forward one frame (Shift: ten frames)" },
    ],
  },
  {
    group: "Undoing",
    items: [
      { keys: ["Ctrl", "Z"], does: "Undo the last change: a trim, a layer, text, music, the mix or the picture" },
      { keys: ["Ctrl", "Shift", "Z"], does: "Redo (Ctrl+Y does too)" },
    ],
  },
  {
    group: "Layers",
    items: [
      { keys: ["Delete"], does: "Remove the selected layer" },
      { keys: ["Ctrl", "D"], does: "Duplicate the selected layer" },
      { keys: ["Esc"], does: "Let go of the selected layer" },
      { keys: ["←", "→"], does: "On a layer's bar in Tracks: nudge it 0.1 s (Shift: 1 s)" },
      { keys: ["Alt", "←", "→"], does: "On a layer's bar in Tracks: move its end" },
    ],
  },
  {
    group: "This list",
    items: [{ keys: ["?"], does: "Show or hide it" }],
  },
];

/** The editor's keyboard shortcuts, as a panel under the title. */
export function ShortcutsHelp({ onClose }) {
  return (
    <section className="shortcuts-help" role="region" aria-label="Keyboard shortcuts">
      <div className="shortcuts-head">
        <b>Keyboard shortcuts</b>
        <button type="button" className="link" onClick={onClose}>
          close
        </button>
      </div>
      <div className="shortcuts-groups">
        {SHORTCUTS.map((g) => (
          <dl key={g.group}>
            <h4>{g.group}</h4>
            {g.items.map((it) => (
              <div key={it.keys.join("+")} className="shortcut">
                <dt>
                  {it.keys.map((k, i) => (
                    <span key={k}>
                      {i > 0 && " + "}
                      <kbd>{k}</kbd>
                    </span>
                  ))}
                </dt>
                <dd>{it.does}</dd>
              </div>
            ))}
          </dl>
        ))}
      </div>
    </section>
  );
}
