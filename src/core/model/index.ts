// プラン §2 のデータモデル一式。
// 全モジュールがここの型を import して使う基礎レイヤ。
// schemaVersion を頭に置き、core/migrations/ で順次マイグレーション可能にしてある。

export const CURRENT_SCHEMA_VERSION = 1;

export type SchemaVersion = 1;

export type Id = string;

export type Resolution = { width: number; height: number };

export type Project = {
  schemaVersion: SchemaVersion;
  id: Id;
  name: string;
  createdAt: number;
  updatedAt: number;
  resolution: Resolution;
  fps: number;
  bgColor: string;
  scenes: Scene[];
  assets: AssetRef[];
  characters: CharacterRig[];
  // 私的利用前提のため meta は最小限。今後マイグレーションで拡張可。
  meta: ProjectMeta;
};

export type ProjectMeta = {
  // フォルダ許可運用で素材フォルダを覚えておくためのハンドル ID (実 FileSystemHandle は IndexedDB 側に保存)。
  characterFolderHandleId?: string;
  // 自動保存の最終時刻 (UI 表示用)。
  lastAutosaveAt?: number;
};

export type Scene = {
  id: Id;
  name: string;
  duration: number; // sec
  tracks: Track[];
};

export type Track =
  | CharacterTrack
  | ImageTrack
  | VideoTrack
  | AudioTrack
  | SubtitleTrack
  | EffectTrack;

export type TrackBase = {
  id: Id;
  name: string;
  muted?: boolean;
  locked?: boolean;
};

export type CharacterTrack = TrackBase & {
  kind: "character";
  clips: CharacterClip[];
};
export type ImageTrack = TrackBase & { kind: "image"; clips: ImageClip[] };
export type VideoTrack = TrackBase & { kind: "video"; clips: VideoClip[] };
export type AudioTrack = TrackBase & {
  kind: "audio";
  role: "voice" | "bgm" | "se";
  clips: AudioClip[];
};
export type SubtitleTrack = TrackBase & {
  kind: "subtitle";
  clips: SubtitleClip[];
};
export type EffectTrack = TrackBase & { kind: "effect"; clips: EffectClip[] };

export type ClipBase = {
  id: Id;
  start: number; // sec, scene-local
  duration: number; // sec
};

export type CharacterClip = ClipBase & {
  characterId: Id;
  position: { x: number; y: number };
  scale: number;
  rotation: number;
  poseTrack?: KeyframeTrack<Pose>; // 全身ボーン姿勢
  expressionTrack?: ExpressionTrack;
  motionId?: Id;
  lipsync?: LipsyncTrack;
};

export type Pose = Record<Id, BoneTransform>;
export type BoneTransform = {
  rotation?: number;
  translation?: { x: number; y: number };
  scale?: { x: number; y: number };
};

export type ImageClip = ClipBase & {
  assetId: Id;
  position: { x: number; y: number };
  scale: number;
  rotation: number;
  opacity: number;
};

export type VideoClip = ClipBase & {
  assetId: Id;
  position: { x: number; y: number };
  scale: number;
  rotation: number;
  opacity: number;
  inPoint: number; // 元動画上の開始位置 (sec)
};

export type AudioSource =
  | { kind: "tts"; speakerId: number; text: string; queryHash: string }
  | { kind: "recording"; recordingAssetId: Id }
  | { kind: "imported" }
  // RVC: 録音した素声を Applio で変換した結果。再生は変換後 wav を使い、
  // リップシンク解析は originalRecordingAssetId(素声)に対して行う。
  | {
      kind: "rvc";
      originalRecordingAssetId: Id;
      modelName: string;
      params: RvcParams;
    };

export type RvcF0Method = "rmvpe" | "harvest" | "crepe" | "pm" | "fcpe";

export type RvcFormantShift = {
  enabled: boolean;
  // Applio の --formant_qfrequency に対応 (基本周波数寄りの強さ)。
  quefrency: number; // 0..16, 既定 1.0
  // Applio の --formant_timbre に対応 (倍音側の強さ)。
  timbre: number; // 0..16, 既定 1.0
};

export type RvcCleanAudio = {
  enabled: boolean;
  // Applio の --clean_strength。0..1。
  strength: number;
};

export type RvcParams = {
  pitch: number; // semitones, default 0
  formantShift: RvcFormantShift;
  f0Method: RvcF0Method;
  indexRatio: number; // 0..1, default 0.75
  protect: number; // 0..0.5, default 0.33
  cleanAudio: RvcCleanAudio;
  // 任意: モデル付属 .index ファイル名 (なければブリッジ側で自動)
  indexName?: string;
};

export const DEFAULT_RVC_PARAMS: RvcParams = {
  pitch: 0,
  formantShift: { enabled: false, quefrency: 1.0, timbre: 1.0 },
  f0Method: "rmvpe",
  indexRatio: 0.75,
  protect: 0.33,
  cleanAudio: { enabled: false, strength: 0.5 },
};

export type AudioClip = ClipBase & {
  assetId: Id;
  source: AudioSource;
  gain: number;
  pan: number;
  inPoint: number;
  waveformAssetId?: Id;
};

export type SubtitleClip = ClipBase & {
  text: string;
  style: SubtitleStyle;
};

export type SubtitleStyle = {
  fontFamily: string;
  fontSize: number;
  fillColor: string;
  strokeColor?: string;
  strokeWidth?: number;
  align: "left" | "center" | "right";
  position: { x: number; y: number };
};

export type EffectClip = ClipBase & {
  effectKind: string;
  params: Record<string, number | string | boolean>;
};

// ─── アセット ───

export type AssetKind = "psd" | "png" | "jpeg" | "video" | "audio" | "wav";

export type AssetRef = {
  id: Id; // SHA-256 contentaddress
  kind: AssetKind;
  name: string;
  byteSize: number;
  // 実体は OPFS に格納し、参照する。
  opfsPath: string;
  importedAt: number;
};

// ─── キャラクターリグ ───

export type CharacterRig = {
  id: Id;
  name: string;
  // 元 PSD のレイヤー名 SHA-1 ベースのキー → レイヤー定義
  layers: RigLayer[];
  bones: Bone[]; // 木構造、root が 1 つ
  swayJoints: SwayJoint[];
  expressionSlots: ExpressionSlot[];
  motions: Motion[];
  lipsyncMouth: LipsyncMouthMapping;
  // PSD 側に紐付くソース情報
  source: {
    psdAssetId?: Id;
    psdName?: string; // ファイル名 (例: サンプルセット.psd)
    rigJsonName?: string; // 例: サンプルセット.rig.json
  };
};

export type RigLayer = {
  id: Id;
  name: string;
  parentBoneId: Id;
  pngAssetId: Id; // OPFS に展開された PNG
  meshType: "sprite" | "grid";
  gridSize?: { cols: number; rows: number }; // grid のみ
  defaultVisible: boolean;
  // フォルダ階層由来のメタ
  groupPath?: string[];
  bounds: { x: number; y: number; w: number; h: number };
  zIndex: number;
};

export type Bone = {
  id: Id;
  name: string;
  parentId: Id | null; // null は root
  pivot: { x: number; y: number };
  defaultRotation: number;
};

export type SwayJoint = {
  id: Id;
  layerId: Id; // 駆動対象レイヤー
  // verlet 縦 N 質点。length は 2..8 程度。
  segments: number;
  stiffness: number; // 0..1
  damping: number; // 0..1
  gravity: number;
  // grid メッシュの場合の質点行 index (sprite なら無視)
  gridRowIndex?: number;
};

export type ExpressionSlotKind = "mouth" | "eye" | "brow" | "cheek" | "custom";

export type ExpressionSlot = {
  id: Id;
  kind: ExpressionSlotKind;
  name: string;
  // 各オプションは「このレイヤー集合を表示する」
  options: ExpressionOption[];
  defaultOptionId: Id;
};

export type ExpressionOption = {
  id: Id;
  name: string;
  visibleLayerIds: Id[];
};

export type Motion = {
  id: Id;
  name: string;
  duration: number;
  // ボーン id → KeyframeTrack
  bones: Record<Id, KeyframeTrack<BoneTransform>>;
};

export type LipsyncMouthMapping = {
  // 母音/特殊 → 表情オプション id (mouth slot 内)
  a?: Id;
  i?: Id;
  u?: Id;
  e?: Id;
  o?: Id;
  n?: Id;
  sil?: Id;
  // モーラ別オプションが揃わない場合の擬似口パクモード
  fallbackMode: "openCloseScale" | "jawDrop" | "none";
};

// ─── キーフレーム & リップシンク ───

export type EaseKind =
  | "linear"
  | "step"
  | "easeIn"
  | "easeOut"
  | "easeInOut";

export type Keyframe<V> = {
  t: number; // sec, clip-local
  value: V;
  ease: EaseKind;
};

export type KeyframeTrack<V> = {
  keys: Keyframe<V>[];
};

export type ExpressionTrack = {
  // slotId → step トラック (オプション ID を保持)
  slots: Record<Id, KeyframeTrack<Id>>;
};

export type LipsyncMode = "mora" | "volume" | "phoneme";

export type LipsyncEvent = {
  t: number; // sec, clip-local
  mora: "a" | "i" | "u" | "e" | "o" | "n" | "sil";
  weight: number; // 0..1
};

export type LipsyncTrack = {
  mode: LipsyncMode;
  events: LipsyncEvent[];
};
