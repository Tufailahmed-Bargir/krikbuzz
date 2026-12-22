"use client";
import { useState, useEffect } from "react";
import { Bell, BellOff } from "lucide-react";
import { toast } from "sonner";

export function Toggle() {
  const [active, setActive] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if ("serviceWorker" in navigator && "PushManager" in window)
      void navigator.serviceWorker.ready
        .then((reg) => reg.pushManager.getSubscription())
        .then((s) => setActive(!!s))
        .catch(() => toast.error("Cannot read alert settings."));
  }, []);
  async function toggle() {
    const key = process.env.NEXT_PUBLIC_VAPID_KEY;
    if (!key || !("PushManager" in window) || !("serviceWorker" in navigator))
      return toast.info("Wicket alerts are unavailable here.");
    setBusy(true);
    try {
      if (!active && (await Notification.requestPermission()) !== "granted") {
        toast.info("Notifications were not enabled.");
        return;
      }
      const registration = await navigator.serviceWorker.getRegistration();
      if (!registration?.active)
        throw new Error("Reload once to activate alerts.");
      const current = await registration.pushManager.getSubscription();
      const sub =
        current ??
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: key,
        }));
      const response = await fetch("/api/notifications", {
        method: active ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sub),
      });
      if (!response.ok) {
        if (!current) await sub.unsubscribe();
        throw new Error("Could not change alerts. Check your account.");
      }
      if (active) await sub.unsubscribe();
      setActive(!active);
      toast.success(active ? "Alerts off" : "Wicket alerts enabled");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <button
      onClick={toggle}
      disabled={busy}
      type="button"
      className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-white/10 px-5 text-sm font-semibold transition-colors hover:bg-white/20 disabled:opacity-55"
      aria-pressed={active}
    >
      {active ? <BellOff size={17} /> : <Bell size={17} />}{" "}
      {busy
        ? "Updating…"
        : active
          ? "Disable wicket alerts"
          : "Enable wicket alerts"}
    </button>
  );
}
