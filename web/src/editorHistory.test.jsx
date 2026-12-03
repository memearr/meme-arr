// @vitest-environment jsdom
//
// Undo, redo and the keyboard shortcuts in the whole editor.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./api.js", () => ({
  api: new Proxy(
    {},
    {
      get: (t, k) =>
        (t[k] ??= vi.fn(() => (String(k).endsWith("Url") ? "" : new Promise(() => {})))),
    }
  ),
}));

import { api } from "./api.js";
import { Editor } from "./Editor.jsx";
import { COALESCE_MS } from "./editHistory.js";

const clip = { rating_key: "k1", title: "Pilot", line: "Say it with pie", start_ms: 1000, end_ms: 4000 };

beforeEach(() => {
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
  window.HTMLMediaElement.prototype.load = vi.fn();
  window.HTMLMediaElement.prototype.pause = vi.fn();
  api.media.mockResolvedValue({ duration_ms: 60_000 });
  api.videoInfo.mockRejectedValue(new Error("no info"));
  api.mediaSubtitles.mockResolvedValue({ cues: [] });
});
afterEach(cleanup);

// The editor with its starting window chosen, which is when it starts to remember changes.
async function open() {
  render(<Editor item={clip} onClose={() => {}} onJob={() => {}} />);
  await act(async () => {});
}
// Edits made closer together than this are one undo step.
const pause = () => act(() => new Promise((r) => setTimeout(r, COALESCE_MS + 60)));
const undoBtn = () => screen.getByRole("button", { name: /Undo/ });
const redoBtn = () => screen.getByRole("button", { name: /Redo/ });
const addLayer = () => fireEvent.click(screen.getAllByText(/^\+ /).find((b) => b.closest("#layers-box")));
const bars = () => screen.getByLabelText("Tracks").querySelectorAll(".mix-bars-lane .mix-bar");
const key = (k, init = {}) => fireEvent.keyDown(document.body, { key: k, ...init });

describe("undo and redo in the editor", () => {
  it("starts with nothing to undo", async () => {
    await open();
    expect(undoBtn().disabled).toBe(true);
    expect(redoBtn().disabled).toBe(true);
  });

  it("undoes and redoes adding a layer", async () => {
    await open();
    addLayer();
    expect(screen.queryByText("Nothing laid over the clip.")).toBeNull();
    expect(undoBtn().disabled).toBe(false);
    fireEvent.click(undoBtn());
    expect(screen.getByText("Nothing laid over the clip.")).toBeTruthy();
    expect(redoBtn().disabled).toBe(false);
    fireEvent.click(redoBtn());
    expect(screen.queryByText("Nothing laid over the clip.")).toBeNull();
  });

  it("undoes with Ctrl+Z, redoes with Ctrl+Shift+Z and Ctrl+Y", async () => {
    await open();
    addLayer();
    key("z", { ctrlKey: true });
    expect(screen.getByText("Nothing laid over the clip.")).toBeTruthy();
    key("z", { ctrlKey: true, shiftKey: true });
    expect(screen.queryByText("Nothing laid over the clip.")).toBeNull();
    key("z", { ctrlKey: true });
    key("y", { ctrlKey: true });
    expect(screen.queryByText("Nothing laid over the clip.")).toBeNull();
  });

  it("undoes the captions, not only the layers", async () => {
    await open();
    fireEvent.click(screen.getByLabelText("Meme text"));
    expect(screen.getByLabelText("Captions over the clip").textContent).toContain("Bottom:");
    key("z", { ctrlKey: true });
    expect(screen.getByLabelText("Captions over the clip").textContent).not.toContain("Bottom:");
  });

  it("goes back through changes made a while apart one at a time", async () => {
    await open();
    addLayer();
    await pause();
    fireEvent.click(screen.getByLabelText("Meme text"));
    await pause();
    key("z", { ctrlKey: true });
    expect(screen.getByLabelText("Captions over the clip").textContent).not.toContain("Bottom:");
    expect(bars().length).toBe(1);
    key("z", { ctrlKey: true });
    expect(bars().length).toBe(0);
  });

  it("lets go of a selected layer that undo took away", async () => {
    await open();
    addLayer();
    fireEvent.click(bars()[0]);
    expect(bars()[0].getAttribute("aria-pressed")).toBe("true");
    key("z", { ctrlKey: true });
    key("Delete"); // nothing is selected any more, so nothing happens
    expect(screen.getByText("Nothing laid over the clip.")).toBeTruthy();
  });
});

describe("the other keyboard shortcuts", () => {
  it("Delete removes the selected layer, and does nothing with none selected", async () => {
    await open();
    key("Delete");
    addLayer(); // a new layer is the selected one
    expect(bars().length).toBe(1);
    key("Delete");
    expect(bars().length).toBe(0);
    key("Delete");
    expect(bars().length).toBe(0);
  });

  it("leaves Delete alone when something else already took it", async () => {
    await open();
    addLayer();
    fireEvent.click(bars()[0]);
    const e = new KeyboardEvent("keydown", { key: "Delete", cancelable: true, bubbles: true });
    e.preventDefault();
    window.dispatchEvent(e);
    expect(bars().length).toBe(1);
  });

  it("Ctrl+D duplicates the selected layer and selects the copy", async () => {
    await open();
    key("d", { ctrlKey: true }); // nothing selected: nothing happens
    addLayer();
    fireEvent.click(bars()[0]);
    key("d", { ctrlKey: true });
    expect(bars().length).toBe(2);
    expect(bars()[1].getAttribute("aria-pressed")).toBe("true");
    expect(bars()[0].getAttribute("aria-pressed")).toBe("false");
  });

  it("Escape lets go of the selected layer", async () => {
    await open();
    addLayer();
    fireEvent.click(bars()[0]);
    key("Escape");
    expect(bars()[0].getAttribute("aria-pressed")).toBe("false");
    key("Escape"); // nothing left to let go of
  });

  it("? and the Keys button show and hide the list, and Escape closes it", async () => {
    await open();
    expect(screen.queryByLabelText("Keyboard shortcuts")).toBeNull();
    key("?", { shiftKey: true });
    expect(screen.getByLabelText("Keyboard shortcuts")).toBeTruthy();
    key("?", { shiftKey: true });
    expect(screen.queryByLabelText("Keyboard shortcuts")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Keys/ }));
    expect(screen.getByText("Remove the selected layer")).toBeTruthy();
    key("Escape");
    expect(screen.queryByLabelText("Keyboard shortcuts")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Keys/ }));
    fireEvent.click(screen.getByText("close"));
    expect(screen.queryByLabelText("Keyboard shortcuts")).toBeNull();
  });
});
