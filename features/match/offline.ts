import { useEffect } from "react";
import type { Delivery } from "./scoring";
import { toast } from "sonner";
export function useOfflineScore(current?: Delivery) {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js")
      .catch(() => toast.error("Offline mode unavailable."));
  }, []);
  useEffect(() => {
    if (!current || !("serviceWorker" in navigator)) return;
    let cancelled = false;
    void navigator.serviceWorker.ready.then((reg) => {
      if (!cancelled) reg.active?.postMessage(current);
    });
    return () => {
      cancelled = true;
    };
  }, [current]);
}
