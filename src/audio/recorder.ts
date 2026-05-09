// MediaRecorder の薄いラッパ。
// 録音停止と同時に webm/opus → WAV (16-bit PCM) に変換し、Applio に投げられる形にする。
// レベルメータ用に AnalyserNode から RMS を吐く。
import { blobToWav } from "./wav";

export type RecorderState = "idle" | "requesting" | "recording" | "stopping";

export type RecorderEvents = {
  onState?: (state: RecorderState) => void;
  onLevel?: (rms: number) => void; // 0..1
  onError?: (err: Error) => void;
};

export class VoiceRecorder {
  private stream: MediaStream | null = null;
  private recorder: MediaRecorder | null = null;
  private chunks: BlobPart[] = [];
  private analyser: AnalyserNode | null = null;
  private audioCtx: AudioContext | null = null;
  private rafId: number | null = null;
  private state: RecorderState = "idle";

  constructor(private events: RecorderEvents = {}) {}

  getState(): RecorderState {
    return this.state;
  }

  private setState(s: RecorderState) {
    this.state = s;
    this.events.onState?.(s);
  }

  async start(): Promise<void> {
    if (this.state !== "idle") return;
    this.setState("requesting");
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: false,
          channelCount: 1,
          sampleRate: 48000,
        },
      });
    } catch (e) {
      this.setState("idle");
      this.events.onError?.(e instanceof Error ? e : new Error(String(e)));
      return;
    }

    this.audioCtx = new (window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    const source = this.audioCtx.createMediaStreamSource(this.stream);
    this.analyser = this.audioCtx.createAnalyser();
    this.analyser.fftSize = 1024;
    source.connect(this.analyser);

    const mimeType = pickMimeType();
    this.chunks = [];
    this.recorder = new MediaRecorder(this.stream, mimeType ? { mimeType } : undefined);
    this.recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) this.chunks.push(ev.data);
    };
    this.recorder.start(250);
    this.setState("recording");
    this.tickLevel();
  }

  private tickLevel = () => {
    if (!this.analyser || this.state !== "recording") return;
    const buf = new Float32Array(this.analyser.fftSize);
    this.analyser.getFloatTimeDomainData(buf);
    let sum = 0;
    for (let i = 0; i < buf.length; i += 1) sum += buf[i] * buf[i];
    const rms = Math.sqrt(sum / buf.length);
    this.events.onLevel?.(Math.min(1, rms * 1.5));
    this.rafId = requestAnimationFrame(this.tickLevel);
  };

  // 停止して 16-bit PCM の WAV Blob を返す。録音されていなければ null。
  async stop(): Promise<Blob | null> {
    if (!this.recorder || this.state !== "recording") return null;
    this.setState("stopping");
    const recorder = this.recorder;
    const stopped: Promise<void> = new Promise((resolve) => {
      recorder.onstop = () => resolve();
    });
    recorder.stop();
    await stopped;

    if (this.rafId != null) cancelAnimationFrame(this.rafId);
    this.rafId = null;
    this.events.onLevel?.(0);

    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    if (this.audioCtx) {
      await this.audioCtx.close();
      this.audioCtx = null;
    }
    this.analyser = null;
    this.recorder = null;

    const raw = new Blob(this.chunks, {
      type: this.chunks[0] instanceof Blob ? (this.chunks[0] as Blob).type : "audio/webm",
    });
    this.chunks = [];
    this.setState("idle");
    return blobToWav(raw);
  }

  async cancel(): Promise<void> {
    if (!this.recorder) return;
    try {
      this.recorder.stop();
    } catch {
      // ignore
    }
    this.stream?.getTracks().forEach((t) => t.stop());
    if (this.audioCtx) await this.audioCtx.close();
    if (this.rafId != null) cancelAnimationFrame(this.rafId);
    this.rafId = null;
    this.stream = null;
    this.audioCtx = null;
    this.analyser = null;
    this.recorder = null;
    this.chunks = [];
    this.setState("idle");
  }
}

function pickMimeType(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
  ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c)) return c;
  }
  return undefined;
}
