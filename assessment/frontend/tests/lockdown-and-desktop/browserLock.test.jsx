import { describe, expect, it } from "vitest";
import { blockedShortcutLabel, fallbackDisplayCount, requestExamFullscreen } from "../../src/media-and-lockdown/browserLock";

function keyEvent(init) {
  return {
    key: init.key,
    ctrlKey: Boolean(init.ctrlKey),
    metaKey: Boolean(init.metaKey),
    shiftKey: Boolean(init.shiftKey),
    altKey: Boolean(init.altKey),
  };
}

describe("browser exam lockdown", () => {
  it("blocks developer tools, print, refresh, and new-tab shortcuts", () => {
    expect(blockedShortcutLabel(keyEvent({ key: "F12" }))).toBe("F12");
    expect(blockedShortcutLabel(keyEvent({ key: "PrintScreen" }))).toBe("PrintScreen");
    expect(blockedShortcutLabel(keyEvent({ key: "i", ctrlKey: true, shiftKey: true }))).toBe("DevTools (I)");
    expect(blockedShortcutLabel(keyEvent({ key: "t", ctrlKey: true }))).toBe("Browser shortcut (T)");
    expect(blockedShortcutLabel(keyEvent({ key: "r", ctrlKey: true }))).toBe("Browser shortcut (R)");
    expect(blockedShortcutLabel(keyEvent({ key: "F4", altKey: true }))).toBe("Alt+F4");
  });

  it("allows ordinary typing", () => {
    expect(blockedShortcutLabel(keyEvent({ key: "a" }))).toBeNull();
    expect(blockedShortcutLabel(keyEvent({ key: "Enter" }))).toBeNull();
  });

  it("keeps the shortcut helper available for the exam lock", () => {
    expect(typeof fallbackDisplayCount).toBe("function");
  });

  it("requests fullscreen with navigationUI hide and falls back cleanly if options reject", async () => {
    const calls = [];
    const doc = { fullscreenElement: null };
    const target = {
      requestFullscreen: async (opts) => {
        calls.push(opts);
        if (opts) throw new Error("options unsupported");
        doc.fullscreenElement = target;
      },
    };
    const ok = await requestExamFullscreen(target, doc);
    expect(ok).toBe(true);
    expect(calls).toEqual([{ navigationUI: "hide" }, undefined]);
  });
});
