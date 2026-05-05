// 「素材フォルダ許可」運用のためのハンドル永続化。
// FileSystemDirectoryHandle は構造化クローン可能なので IndexedDB にそのまま入る。
// 取り出した後は permission を再確認する必要がある。
import { getDb, type FolderHandleRow } from "./db";

export async function saveFolderHandle(
  label: string,
  handle: FileSystemDirectoryHandle,
): Promise<string> {
  const id = crypto.randomUUID();
  const row: FolderHandleRow = {
    id,
    label,
    handle,
    grantedAt: Date.now(),
  };
  await getDb().folderHandles.put(row);
  return id;
}

export async function getFolderHandle(
  id: string,
): Promise<FolderHandleRow | undefined> {
  return getDb().folderHandles.get(id);
}

export async function listFolderHandles(): Promise<FolderHandleRow[]> {
  return getDb().folderHandles.toArray();
}

export async function deleteFolderHandle(id: string): Promise<void> {
  await getDb().folderHandles.delete(id);
}

type WithPermission = FileSystemDirectoryHandle & {
  queryPermission?: (
    desc: { mode: "read" | "readwrite" },
  ) => Promise<PermissionState>;
  requestPermission?: (
    desc: { mode: "read" | "readwrite" },
  ) => Promise<PermissionState>;
};

export async function ensurePermission(
  handle: FileSystemDirectoryHandle,
  mode: "read" | "readwrite" = "readwrite",
): Promise<boolean> {
  const h = handle as WithPermission;
  if (!h.queryPermission || !h.requestPermission) {
    // 古い API 想定。許可されていると仮定。
    return true;
  }
  const current = await h.queryPermission({ mode });
  if (current === "granted") return true;
  const next = await h.requestPermission({ mode });
  return next === "granted";
}
