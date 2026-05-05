import { create } from "zustand";

// 再生状態は React に直接持たせない方針 (プラン §4-1)。
// この store は「再生ボタンが押された/シーク要求」など UI から発生するコマンドと
// 表示上の現在時刻を保持する。実時計は engine 側 (AudioContext.currentTime) が真。
type PlaybackState = {
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  play: () => void;
  pause: () => void;
  toggle: () => void;
  seek: (t: number) => void;
  setDuration: (d: number) => void;
  setCurrentTime: (t: number) => void;
};

export const usePlaybackStore = create<PlaybackState>((set) => ({
  isPlaying: false,
  currentTime: 0,
  duration: 0,
  play: () => set({ isPlaying: true }),
  pause: () => set({ isPlaying: false }),
  toggle: () => set((s) => ({ isPlaying: !s.isPlaying })),
  seek: (t) => set({ currentTime: Math.max(0, t) }),
  setDuration: (d) => set({ duration: d }),
  setCurrentTime: (t) => set({ currentTime: t }),
}));
