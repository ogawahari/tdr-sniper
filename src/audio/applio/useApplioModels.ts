// Applio ブリッジからモデル一覧と health を取得する React hook。
// settingsStore の bridgeBaseUrl 変更に追従する。
import { useCallback, useEffect, useState } from "react";
import { useSettingsStore } from "@/state/settingsStore";
import {
  checkHealth,
  listModels,
  type ApplioHealth,
  type ApplioModel,
} from "./client";

export type ApplioStatus =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "ready"; health: ApplioHealth; models: ApplioModel[] }
  | { kind: "error"; error: string };

export function useApplioModels(): {
  status: ApplioStatus;
  refresh: () => Promise<void>;
  bridgeBaseUrl: string;
} {
  const bridgeBaseUrl = useSettingsStore((s) => s.applio.bridgeBaseUrl);
  const [status, setStatus] = useState<ApplioStatus>({ kind: "idle" });

  const refresh = useCallback(async () => {
    setStatus({ kind: "loading" });
    try {
      const [health, models] = await Promise.all([
        checkHealth(bridgeBaseUrl),
        listModels(bridgeBaseUrl),
      ]);
      setStatus({ kind: "ready", health, models });
    } catch (e) {
      setStatus({
        kind: "error",
        error: e instanceof Error ? e.message : String(e),
      });
    }
  }, [bridgeBaseUrl]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { status, refresh, bridgeBaseUrl };
}
