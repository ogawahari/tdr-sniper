import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  listProjects,
  saveProject,
  deleteProject,
} from "@/storage/projectStore";
import type { ProjectIndexRow } from "@/storage/db";
import { createEmptyProject } from "@/core/model/factory";

export function ProjectListPage() {
  const [rows, setRows] = useState<ProjectIndexRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const refresh = useCallback(async () => {
    try {
      const list = await listProjects();
      setRows(list);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const handleCreate = useCallback(async () => {
    const name = window.prompt("プロジェクト名を入力してください", "Untitled");
    if (!name) return;
    const project = createEmptyProject(name);
    try {
      await saveProject(project);
      navigate(`/projects/${project.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [navigate]);

  const handleDelete = useCallback(
    async (id: string) => {
      if (!window.confirm("このプロジェクトを削除します。よろしいですか?")) return;
      try {
        await deleteProject(id);
        await refresh();
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    },
    [refresh],
  );

  return (
    <main className="page">
      <header className="page-header">
        <h1>プロジェクト</h1>
        <button className="primary" onClick={handleCreate}>
          + 新規プロジェクト
        </button>
      </header>
      {error && <div className="error">{error}</div>}
      {rows == null ? (
        <p>読み込み中…</p>
      ) : rows.length === 0 ? (
        <p className="empty">
          プロジェクトはまだありません。「+ 新規プロジェクト」から作成してください。
        </p>
      ) : (
        <ul className="project-list">
          {rows.map((row) => (
            <li key={row.id} className="project-row">
              <Link to={`/projects/${row.id}`} className="project-link">
                <strong>{row.name}</strong>
                <span className="muted">
                  更新: {new Date(row.updatedAt).toLocaleString()}
                </span>
              </Link>
              <button
                className="ghost"
                onClick={() => handleDelete(row.id)}
                aria-label={`${row.name} を削除`}
              >
                削除
              </button>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
