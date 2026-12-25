import { FRAME_RATE } from "../constants/parameters";

/** 録画するフレーム数を、周期とループ数から求める */
export function getLoopFrameCount(
  periodMs: number,
  loopCount: number,
): number {
  return Math.round((periodMs * loopCount * FRAME_RATE) / 1000);
}

/** フレーム番号が何番目のループに入るかを、0から数えて返す */
export function getLoopIndex(
  frameIndex: number,
  periodMs: number,
): number {
  // 先に掛けて、割り切れる周期で誤差が出ないようにする
  return Math.floor((frameIndex * 1000) / (FRAME_RATE * periodMs));
}
