import { create } from "zustand";
import { temporal } from "zundo";
import { produce } from "immer";
import type { Project } from "@/core/model";
import * as persistence from "@/storage/projectStore";

type ProjectState = {
  project: Project | null;
  dirty: boolean;
  // mutate: project を Immer で書き換える。null の場合は何もしない。
  mutate: (recipe: (draft: Project) => void) => void;
  load: (project: Project) => void;
  clear: () => void;
  save: () => Promise<void>;
};

export const useProjectStore = create<ProjectState>()(
  temporal((set, get) => ({
    project: null,
    dirty: false,
    mutate: (recipe) => {
      const cur = get().project;
      if (!cur) return;
      const next = produce(cur, recipe);
      if (next !== cur) {
        set({ project: next, dirty: true });
      }
    },
    load: (project) => set({ project, dirty: false }),
    clear: () => set({ project: null, dirty: false }),
    save: async () => {
      const cur = get().project;
      if (!cur) return;
      await persistence.saveProject(cur);
      set({ dirty: false });
    },
  })),
);
