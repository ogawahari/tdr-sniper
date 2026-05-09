import { useEffect, useState } from "react";
import {
  type RvcF0Method,
  type RvcParams,
} from "@/core/model";

const F0_METHODS: { value: RvcF0Method; label: string }[] = [
  { value: "rmvpe", label: "rmvpe (推奨)" },
  { value: "fcpe", label: "fcpe" },
  { value: "crepe", label: "crepe" },
  { value: "harvest", label: "harvest" },
  { value: "pm", label: "pm" },
];

type Props = {
  open: boolean;
  initial: RvcParams;
  onClose: () => void;
  onApply: (params: RvcParams) => void;
};

// Applio の代表的な infer パラメータを編集するモーダル。
// 「アフレコボタン」から開く想定。値を変更しても、Apply するまで親に反映しない。
export function ApplioSettingsModal({ open, initial, onClose, onApply }: Props) {
  const [draft, setDraft] = useState<RvcParams>(initial);

  useEffect(() => {
    if (open) setDraft(initial);
  }, [open, initial]);

  if (!open) return null;

  const update = (patch: Partial<RvcParams>) => setDraft((d) => ({ ...d, ...patch }));
  const updateFormant = (patch: Partial<RvcParams["formantShift"]>) =>
    setDraft((d) => ({ ...d, formantShift: { ...d.formantShift, ...patch } }));
  const updateClean = (patch: Partial<RvcParams["cleanAudio"]>) =>
    setDraft((d) => ({ ...d, cleanAudio: { ...d.cleanAudio, ...patch } }));

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <header className="modal-header">
          <h2>アフレコ設定 (Applio / RVC)</h2>
          <button className="ghost" onClick={onClose} aria-label="閉じる">×</button>
        </header>

        <section className="form-section">
          <Slider
            label={`ピッチ調整: ${draft.pitch >= 0 ? "+" : ""}${draft.pitch} 半音`}
            min={-24}
            max={24}
            step={1}
            value={draft.pitch}
            onChange={(v) => update({ pitch: v })}
            hint="女性ボイス→男性: -12, 男性ボイス→女性: +12 が目安"
          />
        </section>

        <section className="form-section">
          <header className="form-section-header">
            <label className="checkbox">
              <input
                type="checkbox"
                checked={draft.formantShift.enabled}
                onChange={(e) => updateFormant({ enabled: e.target.checked })}
              />
              <span>フォルマントシフト</span>
            </label>
          </header>
          <Slider
            label={`Quefrency: ${draft.formantShift.quefrency.toFixed(2)}`}
            min={0}
            max={16}
            step={0.05}
            value={draft.formantShift.quefrency}
            disabled={!draft.formantShift.enabled}
            onChange={(v) => updateFormant({ quefrency: v })}
            hint="基本周波数寄りの強さ"
          />
          <Slider
            label={`Timbre: ${draft.formantShift.timbre.toFixed(2)}`}
            min={0}
            max={16}
            step={0.05}
            value={draft.formantShift.timbre}
            disabled={!draft.formantShift.enabled}
            onChange={(v) => updateFormant({ timbre: v })}
            hint="倍音側の強さ"
          />
        </section>

        <section className="form-section">
          <Slider
            label={`特徴検索の比率 (Index ratio): ${draft.indexRatio.toFixed(2)}`}
            min={0}
            max={1}
            step={0.01}
            value={draft.indexRatio}
            onChange={(v) => update({ indexRatio: v })}
            hint="0 で純粋なピッチ変換、1 で .index 由来の特徴を最大化"
          />
          <Slider
            label={`Protect (子音保護): ${draft.protect.toFixed(2)}`}
            min={0}
            max={0.5}
            step={0.01}
            value={draft.protect}
            onChange={(v) => update({ protect: v })}
            hint="0.5 が無効、小さいほど元の子音を残す"
          />
          <div className="form-row">
            <label htmlFor="f0">F0 抽出法</label>
            <select
              id="f0"
              value={draft.f0Method}
              onChange={(e) => update({ f0Method: e.target.value as RvcF0Method })}
            >
              {F0_METHODS.map((m) => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>
          </div>
        </section>

        <section className="form-section">
          <header className="form-section-header">
            <label className="checkbox">
              <input
                type="checkbox"
                checked={draft.cleanAudio.enabled}
                onChange={(e) => updateClean({ enabled: e.target.checked })}
              />
              <span>音声のクリーンアップ</span>
            </label>
          </header>
          <Slider
            label={`Strength: ${draft.cleanAudio.strength.toFixed(2)}`}
            min={0}
            max={1}
            step={0.05}
            value={draft.cleanAudio.strength}
            disabled={!draft.cleanAudio.enabled}
            onChange={(v) => updateClean({ strength: v })}
            hint="ノイズ抑制の強さ。強すぎると音声が痩せる"
          />
        </section>

        <footer className="modal-footer">
          <button className="ghost" onClick={onClose}>キャンセル</button>
          <button className="primary" onClick={() => { onApply(draft); onClose(); }}>
            適用
          </button>
        </footer>
      </div>
    </div>
  );
}

function Slider({
  label,
  min,
  max,
  step,
  value,
  onChange,
  disabled,
  hint,
}: {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (v: number) => void;
  disabled?: boolean;
  hint?: string;
}) {
  return (
    <div className={`slider-row${disabled ? " disabled" : ""}`}>
      <div className="slider-label">{label}</div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(parseFloat(e.target.value))}
      />
      {hint && <small className="muted">{hint}</small>}
    </div>
  );
}
