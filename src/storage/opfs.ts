// OPFS (Origin Private File System) を抽象化する薄いラッパ。
// プロジェクト本体 (project.json) と asset の実体 (PNG/WAV/MP4 等) はここに格納する。
// IndexedDB は別途 索引・FileSystemHandle 永続化に使う。

const ROOT_DIR = "tdr-sniper";

async function getRoot(): Promise<FileSystemDirectoryHandle> {
  if (!("storage" in navigator) || !navigator.storage.getDirectory) {
    throw new Error(
      "OPFS が利用できません。Chrome / Edge / Safari 16+ をご利用ください。",
    );
  }
  const root = await navigator.storage.getDirectory();
  return root.getDirectoryHandle(ROOT_DIR, { create: true });
}

async function resolvePath(
  segments: string[],
  options: { create: boolean },
): Promise<{
  parent: FileSystemDirectoryHandle;
  name: string;
}> {
  if (segments.length === 0) {
    throw new Error("path: empty");
  }
  let dir = await getRoot();
  for (let i = 0; i < segments.length - 1; i += 1) {
    dir = await dir.getDirectoryHandle(segments[i], { create: options.create });
  }
  return { parent: dir, name: segments[segments.length - 1] };
}

function splitPath(path: string): string[] {
  return path.split("/").filter((p) => p.length > 0);
}

export async function writeFile(
  path: string,
  data: ArrayBuffer | Uint8Array | Blob | string,
): Promise<void> {
  const segments = splitPath(path);
  const { parent, name } = await resolvePath(segments, { create: true });
  const fileHandle = await parent.getFileHandle(name, { create: true });
  const writable = await fileHandle.createWritable();
  try {
    if (typeof data === "string") {
      await writable.write(data);
    } else if (data instanceof Blob) {
      await writable.write(data);
    } else {
      await writable.write(data);
    }
  } finally {
    await writable.close();
  }
}

export async function readFile(path: string): Promise<File> {
  const segments = splitPath(path);
  const { parent, name } = await resolvePath(segments, { create: false });
  const fileHandle = await parent.getFileHandle(name, { create: false });
  return fileHandle.getFile();
}

export async function readJson<T>(path: string): Promise<T> {
  const file = await readFile(path);
  const text = await file.text();
  return JSON.parse(text) as T;
}

export async function writeJson(path: string, value: unknown): Promise<void> {
  await writeFile(path, JSON.stringify(value));
}

export async function deletePath(path: string): Promise<void> {
  const segments = splitPath(path);
  const { parent, name } = await resolvePath(segments, { create: false });
  await parent.removeEntry(name, { recursive: true });
}

export async function listDir(path: string): Promise<string[]> {
  const segments = splitPath(path);
  let dir = await getRoot();
  for (const seg of segments) {
    dir = await dir.getDirectoryHandle(seg, { create: false });
  }
  const out: string[] = [];
  // FileSystemDirectoryHandle は AsyncIterable を実装している (型は環境による)
  // @ts-expect-error - lib.dom の型が古い環境向け
  for await (const [name] of dir.entries()) {
    out.push(name as string);
  }
  return out;
}

export async function exists(path: string): Promise<boolean> {
  try {
    const segments = splitPath(path);
    const { parent, name } = await resolvePath(segments, { create: false });
    try {
      await parent.getFileHandle(name, { create: false });
      return true;
    } catch {
      await parent.getDirectoryHandle(name, { create: false });
      return true;
    }
  } catch {
    return false;
  }
}

export async function persistStorage(): Promise<boolean> {
  if (
    typeof navigator === "undefined" ||
    !navigator.storage ||
    !navigator.storage.persist
  ) {
    return false;
  }
  return navigator.storage.persist();
}
