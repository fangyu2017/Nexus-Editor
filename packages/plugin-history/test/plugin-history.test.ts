import { createEditor } from "@floatboat/nexus-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createHistoryPlugin } from "../src/index";

afterEach(() => {
  vi.useRealTimers();
});

describe("@floatboat/nexus-plugin-history", () => {
  it("undoes the most recent document change through codemirror key handling", () => {
    const container = document.createElement("div");
    const editor = createEditor({
      container,
      initialValue: "start",
      plugins: [createHistoryPlugin()]
    });

    const content = container.querySelector("[contenteditable='true']");

    editor.setDocument("next");

    content?.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "z",
        ctrlKey: true,
        bubbles: true,
        cancelable: true
      })
    );

    expect(editor.getDocument()).toBe("start");
    editor.destroy();
  });

  it("redoes an undone change through codemirror key handling", () => {
    const container = document.createElement("div");
    const editor = createEditor({
      container,
      initialValue: "start",
      plugins: [createHistoryPlugin()]
    });

    const content = container.querySelector("[contenteditable='true']");

    editor.setDocument("next");

    content?.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "z",
        ctrlKey: true,
        bubbles: true,
        cancelable: true
      })
    );

    content?.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "y",
        ctrlKey: true,
        bubbles: true,
        cancelable: true
      })
    );

    expect(editor.getDocument()).toBe("next");
    editor.destroy();
  });
});

describe("undo/redo grouping", () => {
  it("groups adjacent changes within newGroupDelay into a single undo step", () => {
    vi.useFakeTimers();
    const container = document.createElement("div");
    const editor = createEditor({
      container,
      initialValue: "",
      plugins: [createHistoryPlugin({ newGroupDelay: 1000 })]
    });

    vi.setSystemTime(1000);
    editor.setDocument("a");
    vi.setSystemTime(1500); // 500ms later — inside the 1000ms window
    editor.setDocument("ab");

    expect(editor.getDocument()).toBe("ab");
    expect(editor.undo()).toBe(true);
    expect(editor.getDocument()).toBe("");

    editor.destroy();
  });

  it("splits changes into separate undo steps when newGroupDelay is 0", () => {
    vi.useFakeTimers();
    const container = document.createElement("div");
    const editor = createEditor({
      container,
      initialValue: "",
      plugins: [createHistoryPlugin({ newGroupDelay: 0 })]
    });

    vi.setSystemTime(1000);
    editor.setDocument("a");
    vi.setSystemTime(2000);
    editor.setDocument("ab");

    expect(editor.undo()).toBe(true);
    expect(editor.getDocument()).toBe("a");
    expect(editor.undo()).toBe(true);
    expect(editor.getDocument()).toBe("");

    editor.destroy();
  });

  it("splits changes that land outside newGroupDelay into separate steps", () => {
    vi.useFakeTimers();
    const container = document.createElement("div");
    const editor = createEditor({
      container,
      initialValue: "",
      plugins: [createHistoryPlugin({ newGroupDelay: 100 })]
    });

    vi.setSystemTime(1000);
    editor.setDocument("a");
    vi.setSystemTime(2000); // 1000ms later — outside the 100ms window
    editor.setDocument("ab");

    expect(editor.undo()).toBe(true);
    expect(editor.getDocument()).toBe("a");

    editor.destroy();
  });

  it("accepts minDepth without breaking undo", () => {
    const container = document.createElement("div");
    const editor = createEditor({
      container,
      initialValue: "start",
      plugins: [createHistoryPlugin({ minDepth: 1 })]
    });

    editor.setDocument("next");
    expect(editor.undo()).toBe(true);
    expect(editor.getDocument()).toBe("start");

    editor.destroy();
  });
});
