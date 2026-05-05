import {
  CURRENT_SCHEMA_VERSION,
  type Project,
  type SchemaVersion,
} from "../model";

type AnyProject = Project & { schemaVersion: number };

// 旧バージョン → 次バージョンへの単方向マイグレーション関数を並べる。
// 例: const migrations: Record<number, (p: AnyProject) => AnyProject> = { 1: (p) => ({...p, schemaVersion: 2}) }
const migrations: Partial<Record<number, (p: AnyProject) => AnyProject>> = {};

export function migrateProject(raw: unknown): Project {
  if (!raw || typeof raw !== "object") {
    throw new Error("project: invalid payload");
  }
  let p = raw as AnyProject;
  if (typeof p.schemaVersion !== "number") {
    throw new Error("project: missing schemaVersion");
  }
  while (p.schemaVersion < CURRENT_SCHEMA_VERSION) {
    const step = migrations[p.schemaVersion];
    if (!step) {
      throw new Error(
        `project: no migration registered for schemaVersion ${p.schemaVersion}`,
      );
    }
    p = step(p);
  }
  if (p.schemaVersion !== CURRENT_SCHEMA_VERSION) {
    throw new Error(
      `project: schemaVersion ${p.schemaVersion} is newer than supported ${CURRENT_SCHEMA_VERSION}`,
    );
  }
  return p as Project;
}

export type { SchemaVersion };
