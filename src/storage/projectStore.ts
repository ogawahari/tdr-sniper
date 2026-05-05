// プロジェクトの永続化 API: OPFS に project.json を置き、Dexie に索引行を持つ。
import type { Project } from "@/core/model";
import { migrateProject } from "@/core/migrations";
import * as opfs from "./opfs";
import { getDb, type ProjectIndexRow } from "./db";

function projectDir(id: string): string {
  return `projects/${id}`;
}
function projectJsonPath(id: string): string {
  return `${projectDir(id)}/project.json`;
}

export async function saveProject(project: Project): Promise<void> {
  const stamped: Project = { ...project, updatedAt: Date.now() };
  await opfs.writeJson(projectJsonPath(project.id), stamped);
  const row: ProjectIndexRow = {
    id: project.id,
    name: project.name,
    createdAt: project.createdAt,
    updatedAt: stamped.updatedAt,
    opfsDir: projectDir(project.id),
  };
  await getDb().projects.put(row);
}

export async function loadProject(id: string): Promise<Project> {
  const raw = await opfs.readJson<unknown>(projectJsonPath(id));
  return migrateProject(raw);
}

export async function listProjects(): Promise<ProjectIndexRow[]> {
  const rows = await getDb().projects.orderBy("updatedAt").reverse().toArray();
  return rows;
}

export async function deleteProject(id: string): Promise<void> {
  try {
    await opfs.deletePath(projectDir(id));
  } catch {
    // OPFS 側に既に存在しない場合も索引は消す
  }
  await getDb().projects.delete(id);
}
