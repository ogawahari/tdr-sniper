import { CURRENT_SCHEMA_VERSION, type Project, type Scene } from "./index";

export function createProjectId(): string {
  return crypto.randomUUID();
}

export function createEmptyProject(name: string): Project {
  const now = Date.now();
  const scene: Scene = {
    id: crypto.randomUUID(),
    name: "Scene 1",
    duration: 60,
    tracks: [],
  };
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    id: createProjectId(),
    name,
    createdAt: now,
    updatedAt: now,
    resolution: { width: 1920, height: 1080 },
    fps: 30,
    bgColor: "#101015",
    scenes: [scene],
    assets: [],
    characters: [],
    meta: {},
  };
}
