import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useProjectStore } from "@/state/projectStore";
import { loadProject } from "@/storage/projectStore";

export function EditorPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const project = useProjectStore((s) => s.project);
  const load = useProjectStore((s) => s.load);
  const save = useProjectStore((s) => s.save);
  const dirty = useProjectStore((s) => s.dirty);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!projectId) return;
    let cancelled = false;
    loadProject(projectId)
      .then((p) => {
        if (!cancelled) load(p);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      });
    return () => {
      cancelled = true;
    };
  }, [projectId, load]);

  if (error) {
    return (
      <main className="page">
        <p className="error">プロジェクトを読み込めませんでした: {error}</p>
        <Link to="/projects">← 一覧に戻る</Link>
      </main>
    );
  }
  if (!project || project.id !== projectId) {
    return (
      <main className="page">
        <p>プロジェクトを読み込み中…</p>
      </main>
    );
  }

  return (
    <main className="editor-grid">
      <aside className="panel panel-asset">
        <header>
          <h2>アセット</h2>
        </header>
        <p className="muted">M1 で素材フォルダ + PSD インポートを追加します。</p>
      </aside>
      <section className="panel panel-preview">
        <header className="preview-header">
          <Link to="/projects" className="ghost">
            ← 一覧
          </Link>
          <h2>{project.name}</h2>
          <button className="primary" disabled={!dirty} onClick={() => save()}>
            {dirty ? "保存" : "保存済み"}
          </button>
        </header>
        <div className="preview-canvas-placeholder">
          <span>
            {project.resolution.width}×{project.resolution.height} / {project.fps}fps
          </span>
        </div>
      </section>
      <aside className="panel panel-property">
        <header>
          <h2>プロパティ</h2>
        </header>
        <p className="muted">クリップを選択するとここに編集 UI を表示します。</p>
      </aside>
      <section className="panel panel-timeline">
        <header>
          <h2>タイムライン</h2>
        </header>
        <p className="muted">M2 で実装します。</p>
      </section>
    </main>
  );
}
