import { describe, expect, it } from "vitest";
import { getLoopFrameCount, getLoopIndex } from "./loopTiming";

describe("loopTiming", () => {
  it("周期とループ数からフレーム数を求める", () => {
    expect(getLoopFrameCount(2500, 3)).toBe(450);
    expect(getLoopFrameCount(500, 1)).toBe(30);
    expect(getLoopFrameCount(700, 3)).toBe(126);
  });

  it("どの周期でも、指定したループ数を超えない", () => {
    for (let periodMs = 500; periodMs <= 8000; periodMs += 100) {
      for (const loopCount of [1, 3, 20]) {
        const frameCount = getLoopFrameCount(periodMs, loopCount);
        expect(getLoopIndex(0, periodMs)).toBe(0);
        expect(getLoopIndex(frameCount - 1, periodMs)).toBe(loopCount - 1);
        expect(getLoopIndex(frameCount, periodMs)).toBe(loopCount);
      }
    }
  });
});
