import { useEffect, useState } from "react";
import { Outlet } from "react-router-dom";
import { persistStorage } from "@/storage/opfs";

export function App() {
  const [isolated, setIsolated] = useState<boolean | null>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);

  useEffect(() => {
    setIsolated(typeof crossOriginIsolated === "boolean" ? crossOriginIsolated : false);
    persistStorage().then(setPersisted).catch(() => setPersisted(false));
  }, []);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">tdr-sniper</div>
        <div className="status">
          <StatusPill
            label={`crossOriginIsolated: ${isolated == null ? "…" : String(isolated)}`}
            ok={isolated === true}
          />
          <StatusPill
            label={`storage.persist: ${persisted == null ? "…" : String(persisted)}`}
            ok={persisted === true}
          />
        </div>
      </header>
      <Outlet />
    </div>
  );
}

function StatusPill({ label, ok }: { label: string; ok: boolean }) {
  return (
    <span className={`pill ${ok ? "pill-ok" : "pill-warn"}`}>{label}</span>
  );
}
