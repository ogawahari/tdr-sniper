import { useEffect, useMemo, useRef, useState } from "react";
import { VoiceRecorder, type RecorderState } from "@/audio/recorder";
import { convertVoice } from "@/audio/applio/client";
import { useApplioModels } from "@/audio/applio/useApplioModels";
import { useSettingsStore } from "@/state/settingsStore";
import { ApplioSettingsModal } from "./ApplioSettingsModal";
import type { RvcParams } from "@/core/model";

type Take = {
  id: string;
  recordedAt: number;
  originalUrl: string;
  originalBlob: Blob;
  convertedUrl?: string;
  convertedBlob?: Blob;
  modelName?: string;
  status: "ready" | "converting" | "error";
  error?: string;
};

// 録音 → RVC 変換 → 結果を確認できるパネル。
// 編集項目の「ボイス」欄として右サイドに常駐し、
// 後続マイルストーンで選択中 AudioClip と紐付ける。
export function VoicePanel() {
  const { status, refresh, bridgeBaseUrl } = useApplioModels();
  const settings = useSettingsStore((s) => s.applio);
  const setDefaultModel = useSettingsStore((s) => s.setApplioDefaultModel);
  const setDefaultParams = useSettingsStore((s) => s.setApplioDefaultParams);

  const [recState, setRecState] = useState<RecorderState>("idle");
  const [level, setLevel] = useState(0);
  const [takes, setTakes] = useState<Take[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const recorderRef = useRef<VoiceRecorder | null>(null);

  if (!recorderRef.current) {
    recorderRef.current = new VoiceRecorder({
      onState: setRecState,
      onLevel: setLevel,
      onError: (e) => setError(e.message),
    });
  }

  // モデル一覧が来たら、未選択なら先頭を既定にする。
  const models = status.kind === "ready" ? status.models : [];
  useEffect(() => {
    if (
      status.kind === "ready" &&
      !settings.defaultModelName &&
      status.models.length > 0
    ) {
      setDefaultModel(status.models[0].name);
    }
  }, [status, settings.defaultModelName, setDefaultModel]);

  // 録音終了時のハンドラ。stop() 完了 = WAV 化済みなのでそのまま RVC に流す。
  const handleStop = async () => {
    const recorder = recorderRef.current;
    if (!recorder) return;
    const wav = await recorder.stop();
    if (!wav) return;
    const id = crypto.randomUUID();
    const originalUrl = URL.createObjectURL(wav);
    const take: Take = {
      id,
      recordedAt: Date.now(),
      originalUrl,
      originalBlob: wav,
      status: settings.defaultModelName ? "converting" : "ready",
      modelName: settings.defaultModelName ?? undefined,
    };
    setTakes((prev) => [take, ...prev]);

    if (!settings.defaultModelName) {
      // モデル未選択なら素のまま並べる。
      return;
    }
    try {
      const converted = await convertVoice(bridgeBaseUrl, {
        audio: wav,
        modelName: settings.defaultModelName,
        params: settings.defaultParams,
      });
      const convertedUrl = URL.createObjectURL(converted);
      setTakes((prev) =>
        prev.map((t) =>
          t.id === id
            ? { ...t, status: "ready", convertedBlob: converted, convertedUrl }
            : t,
        ),
      );
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setTakes((prev) =>
        prev.map((t) => (t.id === id ? { ...t, status: "error", error: msg } : t)),
      );
    }
  };

  const handleReConvert = async (take: Take) => {
    const modelName = settings.defaultModelName;
    if (!modelName) {
      setError("モデルを選択してください");
      return;
    }
    setTakes((prev) =>
      prev.map((t) =>
        t.id === take.id
          ? { ...t, status: "converting", error: undefined, modelName }
          : t,
      ),
    );
    try {
      const converted = await convertVoice(bridgeBaseUrl, {
        audio: take.originalBlob,
        modelName,
        params: settings.defaultParams,
      });
      const convertedUrl = URL.createObjectURL(converted);
      // 古い ObjectURL を解放
      if (take.convertedUrl) URL.revokeObjectURL(take.convertedUrl);
      setTakes((prev) =>
        prev.map((t) =>
          t.id === take.id
            ? { ...t, status: "ready", convertedBlob: converted, convertedUrl }
            : t,
        ),
      );
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setTakes((prev) =>
        prev.map((t) =>
          t.id === take.id ? { ...t, status: "error", error: msg } : t,
        ),
      );
    }
  };

  const handleDelete = (take: Take) => {
    URL.revokeObjectURL(take.originalUrl);
    if (take.convertedUrl) URL.revokeObjectURL(take.convertedUrl);
    setTakes((prev) => prev.filter((t) => t.id !== take.id));
  };

  const handleApplyParams = (params: RvcParams) => {
    setDefaultParams(params);
  };

  const recordButtonLabel = useMemo(() => {
    switch (recState) {
      case "requesting":
        return "マイク許可待ち…";
      case "recording":
        return "停止 (RVC 変換)";
      case "stopping":
        return "停止中…";
      default:
        return "録音";
    }
  }, [recState]);

  const handleRecordClick = async () => {
    setError(null);
    if (recState === "idle") {
      await recorderRef.current?.start();
    } else if (recState === "recording") {
      await handleStop();
    }
  };

  return (
    <div className="voice-panel">
      <header>
        <h2>ボイス</h2>
      </header>

      <section className="voice-section">
        <label htmlFor="rvc-model">RVC モデル</label>
        <div className="model-row">
          <select
            id="rvc-model"
            value={settings.defaultModelName ?? ""}
            onChange={(e) => setDefaultModel(e.target.value || null)}
            disabled={status.kind !== "ready"}
          >
            {status.kind === "ready" && status.models.length === 0 && (
              <option value="">(モデルなし)</option>
            )}
            {status.kind !== "ready" && <option value="">読み込み中…</option>}
            {models.map((m) => (
              <option key={m.name} value={m.name}>
                {m.name}
                {m.indexPath ? "" : " (index なし)"}
              </option>
            ))}
          </select>
          <button className="ghost" onClick={() => refresh()} title="モデル一覧を再取得">
            ⟳
          </button>
        </div>
        <BridgeStatus
          status={status}
          bridgeBaseUrl={bridgeBaseUrl}
          onRetry={refresh}
        />
      </section>

      <section className="voice-section">
        <div className="record-row">
          <button
            className={`record-btn ${recState === "recording" ? "recording" : ""}`}
            disabled={recState === "stopping" || recState === "requesting"}
            onClick={handleRecordClick}
          >
            <span className="dot" />
            {recordButtonLabel}
          </button>
          <button className="ghost" onClick={() => setSettingsOpen(true)}>
            アフレコ設定
          </button>
        </div>
        <LevelMeter level={level} active={recState === "recording"} />
        {error && <div className="error">{error}</div>}
      </section>

      <section className="voice-section voice-takes">
        <h3>テイク</h3>
        {takes.length === 0 && (
          <p className="muted">録音ボタンを押すと、ここに変換結果が並びます。</p>
        )}
        <ul className="take-list">
          {takes.map((take) => (
            <TakeRow
              key={take.id}
              take={take}
              onReConvert={() => handleReConvert(take)}
              onDelete={() => handleDelete(take)}
            />
          ))}
        </ul>
      </section>

      <ApplioSettingsModal
        open={settingsOpen}
        initial={settings.defaultParams}
        onClose={() => setSettingsOpen(false)}
        onApply={handleApplyParams}
      />
    </div>
  );
}

function BridgeStatus({
  status,
  bridgeBaseUrl,
  onRetry,
}: {
  status: ReturnType<typeof useApplioModels>["status"];
  bridgeBaseUrl: string;
  onRetry: () => void;
}) {
  if (status.kind === "loading" || status.kind === "idle") {
    return <small className="muted">ブリッジ接続中… ({bridgeBaseUrl})</small>;
  }
  if (status.kind === "error") {
    return (
      <div className="warn">
        <small>ブリッジに接続できません: {status.error}</small>
        <small>
          <code>tools/applio-bridge/start.bat C:\Applio</code> を起動してください。
        </small>
        <button className="ghost" onClick={onRetry}>再試行</button>
      </div>
    );
  }
  return (
    <small className="muted">
      接続済 ({status.models.length} モデル) · Applio: {status.health.applioPath}
    </small>
  );
}

function LevelMeter({ level, active }: { level: number; active: boolean }) {
  const pct = Math.min(100, Math.round(level * 100));
  return (
    <div className={`level-meter ${active ? "active" : ""}`} aria-hidden>
      <div className="level-fill" style={{ width: `${pct}%` }} />
    </div>
  );
}

function TakeRow({
  take,
  onReConvert,
  onDelete,
}: {
  take: Take;
  onReConvert: () => void;
  onDelete: () => void;
}) {
  return (
    <li className="take-row">
      <div className="take-meta">
        <strong>{new Date(take.recordedAt).toLocaleTimeString()}</strong>
        {take.modelName && <small className="muted">→ {take.modelName}</small>}
      </div>
      <div className="take-players">
        <div>
          <small className="muted">素声</small>
          <audio controls src={take.originalUrl} />
        </div>
        <div>
          <small className="muted">RVC 変換</small>
          {take.status === "converting" && <small>変換中…</small>}
          {take.status === "error" && (
            <small className="error-inline">エラー: {take.error}</small>
          )}
          {take.status === "ready" && take.convertedUrl && (
            <audio controls src={take.convertedUrl} />
          )}
          {take.status === "ready" && !take.convertedUrl && (
            <small className="muted">(モデル未指定 / 変換なし)</small>
          )}
        </div>
      </div>
      <div className="take-actions">
        <button
          className="ghost"
          onClick={onReConvert}
          disabled={take.status === "converting"}
        >
          再変換
        </button>
        <button className="ghost" onClick={onDelete}>削除</button>
      </div>
    </li>
  );
}
