// アプリ全体の設定 (プロジェクトに依存しない)。
// localStorage に永続化する。
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import {
  DEFAULT_RVC_PARAMS,
  type RvcParams,
} from "@/core/model";

export type Settings = {
  voicevoxBaseUrl: string;
  applio: {
    bridgeBaseUrl: string;
    defaultModelName: string | null;
    defaultParams: RvcParams;
    // 録音時に「常に元音声も保持する」フラグ。
    // リップシンク精度のため既定 ON。
    keepOriginalRecording: boolean;
  };
};

type SettingsState = Settings & {
  setVoicevoxBaseUrl: (url: string) => void;
  setApplioBridgeBaseUrl: (url: string) => void;
  setApplioDefaultModel: (name: string | null) => void;
  setApplioDefaultParams: (p: RvcParams) => void;
  setKeepOriginalRecording: (v: boolean) => void;
};

const DEFAULT: Settings = {
  voicevoxBaseUrl: "http://127.0.0.1:50021",
  applio: {
    bridgeBaseUrl: "http://127.0.0.1:7866",
    defaultModelName: null,
    defaultParams: DEFAULT_RVC_PARAMS,
    keepOriginalRecording: true,
  },
};

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      ...DEFAULT,
      setVoicevoxBaseUrl: (voicevoxBaseUrl) => set({ voicevoxBaseUrl }),
      setApplioBridgeBaseUrl: (url) =>
        set((s) => ({ applio: { ...s.applio, bridgeBaseUrl: url } })),
      setApplioDefaultModel: (name) =>
        set((s) => ({ applio: { ...s.applio, defaultModelName: name } })),
      setApplioDefaultParams: (p) =>
        set((s) => ({ applio: { ...s.applio, defaultParams: p } })),
      setKeepOriginalRecording: (v) =>
        set((s) => ({ applio: { ...s.applio, keepOriginalRecording: v } })),
    }),
    {
      name: "tdr-sniper:settings",
      storage: createJSONStorage(() => localStorage),
    },
  ),
);
