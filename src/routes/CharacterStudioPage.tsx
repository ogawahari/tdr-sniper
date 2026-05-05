import { Link, useParams } from "react-router-dom";

export function CharacterStudioPage() {
  const { projectId, characterId } = useParams<{
    projectId: string;
    characterId: string;
  }>();
  return (
    <main className="page">
      <header className="page-header">
        <h1>キャラクタースタジオ</h1>
        <Link to={`/projects/${projectId}`}>← エディタに戻る</Link>
      </header>
      <p className="muted">
        characterId: <code>{characterId}</code> のリグ編集 UI は M1 / M3 で実装します。
      </p>
    </main>
  );
}
