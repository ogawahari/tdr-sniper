import { create } from "zustand";

// 「現在どのシーンを編集中か」「どのトラック/クリップが選択中か」「タイムラインのズーム」など
// プロジェクト本体ではなく "編集セッション" 由来の情報を持つ。
// undo/redo の対象外。
export type Selection = {
  trackIds: string[];
  clipIds: string[];
};

type EditorState = {
  activeSceneId: string | null;
  selection: Selection;
  timelineZoom: number; // pixels per second
  setActiveScene: (id: string | null) => void;
  select: (sel: Partial<Selection>) => void;
  clearSelection: () => void;
  setZoom: (z: number) => void;
};

export const useEditorStore = create<EditorState>((set) => ({
  activeSceneId: null,
  selection: { trackIds: [], clipIds: [] },
  timelineZoom: 100,
  setActiveScene: (id) => set({ activeSceneId: id }),
  select: (sel) =>
    set((s) => ({ selection: { ...s.selection, ...sel } })),
  clearSelection: () =>
    set({ selection: { trackIds: [], clipIds: [] } }),
  setZoom: (z) => set({ timelineZoom: z }),
}));
