// Applio ブリッジ (tools/applio-bridge/server.py) を叩く HTTP クライアント。
// ブリッジは安定 JSON+WAV API を提供し、Applio 本体のバージョン差異を吸収する。
import type { RvcParams } from "@/core/model";

export type ApplioHealth = {
  ok: boolean;
  applioPath: string;
  version?: string;
};

export type ApplioModel = {
  name: string;
  modelPath: string;
  indexPath?: string;
};

async function ok<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Applio bridge ${res.status}: ${text || res.statusText}`);
  }
  return res.json() as Promise<T>;
}

export async function checkHealth(baseUrl: string): Promise<ApplioHealth> {
  const res = await fetch(joinUrl(baseUrl, "/health"), {
    method: "GET",
    cache: "no-store",
  });
  return ok<ApplioHealth>(res);
}

export async function listModels(baseUrl: string): Promise<ApplioModel[]> {
  const res = await fetch(joinUrl(baseUrl, "/models"), {
    method: "GET",
    cache: "no-store",
  });
  return ok<ApplioModel[]>(res);
}

export type ConvertOptions = {
  audio: Blob;
  modelName: string;
  params: RvcParams;
  signal?: AbortSignal;
};

// 録音した素声 wav を RVC 変換し、変換後 wav を Blob で返す。
export async function convertVoice(
  baseUrl: string,
  options: ConvertOptions,
): Promise<Blob> {
  const form = new FormData();
  const p = options.params;
  form.append("audio", options.audio, "input.wav");
  form.append("model", options.modelName);
  form.append("pitch", String(p.pitch));
  form.append("f0_method", p.f0Method);
  form.append("index_ratio", String(p.indexRatio));
  form.append("protect", String(p.protect));
  form.append("formant_shifting", p.formantShift.enabled ? "true" : "false");
  form.append("formant_qfrequency", String(p.formantShift.quefrency));
  form.append("formant_timbre", String(p.formantShift.timbre));
  form.append("clean_audio", p.cleanAudio.enabled ? "true" : "false");
  form.append("clean_strength", String(p.cleanAudio.strength));
  if (p.indexName) {
    form.append("index_name", p.indexName);
  }
  const res = await fetch(joinUrl(baseUrl, "/infer"), {
    method: "POST",
    body: form,
    signal: options.signal,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Applio bridge /infer ${res.status}: ${text || res.statusText}`);
  }
  return res.blob();
}

function joinUrl(base: string, path: string): string {
  const b = base.endsWith("/") ? base.slice(0, -1) : base;
  const p = path.startsWith("/") ? path : `/${path}`;
  return `${b}${p}`;
}
