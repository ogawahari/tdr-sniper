// IndexedDB (Dexie) 索引層。
// プロジェクト本体は OPFS に置くが、一覧表示やフォルダハンドル永続化は
// IndexedDB 経由のほうが軽量で構造化検索に向く。
import Dexie, { type Table } from "dexie";

export type ProjectIndexRow = {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  // OPFS 内のディレクトリ (例: projects/<id>)
  opfsDir: string;
  thumbnailDataUrl?: string;
};

export type FolderHandleRow = {
  id: string; // UUID
  label: string;
  // FileSystemDirectoryHandle はシリアライズ可能 (構造化クローン経由で IndexedDB に保存できる)。
  handle: FileSystemDirectoryHandle;
  grantedAt: number;
};

export class TdrDatabase extends Dexie {
  projects!: Table<ProjectIndexRow, string>;
  folderHandles!: Table<FolderHandleRow, string>;

  constructor() {
    super("tdr-sniper");
    this.version(1).stores({
      projects: "id, name, updatedAt",
      folderHandles: "id, grantedAt",
    });
  }
}

let dbSingleton: TdrDatabase | null = null;

export function getDb(): TdrDatabase {
  if (!dbSingleton) {
    dbSingleton = new TdrDatabase();
  }
  return dbSingleton;
}
