"use client";
import { useEffect, useRef, useState } from "react";

declare global {
  interface Window {
    FB?: { init: (options: Record<string, unknown>) => void; login: (callback: (result: { authResponse?: { code?: string } }) => void, options: Record<string, unknown>) => void };
    fbAsyncInit?: () => void;
  }
}
type Connection = { phaseReady: boolean; connected: boolean; displayPhone: string | null; fallbackToEmail: boolean; monthlyLimit: number };

export function WhatsAppConnectCard() {
  const [connection, setConnection] = useState<Connection | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const signupAssets = useRef<{ businessAccountId: string; phoneNumberId: string } | null>(null);
  const appId = process.env.NEXT_PUBLIC_META_APP_ID;
  const configId = process.env.NEXT_PUBLIC_META_EMBEDDED_SIGNUP_CONFIG_ID;
  async function refresh() { const r = await fetch("/api/integrations/whatsapp/connect"); if (r.ok) setConnection(await r.json()); }
  useEffect(() => {
    let active = true;
    fetch("/api/integrations/whatsapp/connect")
      .then((response) => response.ok ? response.json() : null)
      .then((data) => { if (active && data) setConnection(data); })
      .catch(() => undefined);
    const handler = (event: MessageEvent) => {
      if (!["https://www.facebook.com", "https://web.facebook.com"].includes(event.origin)) return;
      let data = event.data;
      if (typeof data === "string") { try { data = JSON.parse(data); } catch { return; } }
      if (data?.type === "WA_EMBEDDED_SIGNUP" && data.event === "FINISH") {
        signupAssets.current = { businessAccountId: String(data.data?.waba_id || ""), phoneNumberId: String(data.data?.phone_number_id || "") };
      }
    };
    window.addEventListener("message", handler);
    if (appId) {
      const init = () => window.FB?.init({ appId, autoLogAppEvents: true, xfbml: false, version: "v22.0" });
      if (window.FB) init(); else { window.fbAsyncInit = init; if (!document.getElementById("facebook-jssdk")) { const script = document.createElement("script"); script.id = "facebook-jssdk"; script.src = "https://connect.facebook.net/en_US/sdk.js"; script.async = true; document.body.appendChild(script); } }
    }
    return () => { active = false; window.removeEventListener("message", handler); };
  }, [appId]);
  async function connect() {
    if (!appId || !configId || !window.FB) { setMessage("Meta Embedded Signup is not configured or the Facebook SDK has not loaded."); return; }
    setBusy(true); setMessage("");
    window.FB.login(async result => {
      const assets = signupAssets.current;
      if (!result.authResponse?.code || !assets?.businessAccountId || !assets.phoneNumberId) { setMessage("WhatsApp signup was canceled or did not return a business phone number."); setBusy(false); return; }
      const response = await fetch("/api/integrations/whatsapp/connect", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: result.authResponse.code, ...assets }) });
      const data = await response.json();
      setMessage(response.ok ? "WhatsApp Business connected." : data.error || "Connection failed.");
      await refresh(); setBusy(false);
    }, { config_id: configId, response_type: "code", override_default_response_type: true, extras: { setup: {}, featureType: "whatsapp_business_app_onboarding", sessionInfoVersion: "3" } });
  }
  async function disconnect() {
    setBusy(true); const response = await fetch("/api/integrations/whatsapp/connect", { method: "DELETE" });
    setMessage(response.ok ? "WhatsApp Business disconnected." : "Could not disconnect WhatsApp Business."); await refresh(); setBusy(false);
  }
  async function toggleFallback(fallbackToEmail: boolean) {
    const response = await fetch("/api/integrations/whatsapp/connect", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fallbackToEmail }) });
    if (response.ok) await refresh();
  }
  return <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
    <h2 className="text-base font-semibold text-slate-900">WhatsApp Business Platform</h2>
    <p className="text-sm text-slate-600">Connect your own WhatsApp Business Account through Meta Embedded Signup. Only approved message templates are sent.</p>
    {connection?.connected ? <p className="text-sm text-emerald-700">Connected · {connection.displayPhone || "Business number"} · {connection.monthlyLimit} messages/month</p> : <p className="text-sm text-slate-500">{connection?.phaseReady ? "Not connected" : "Not enabled. Meta Embedded Signup v5 and authorized test-number checks are pending."}</p>}
    {connection?.connected && <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={connection.fallbackToEmail} onChange={e => toggleFallback(e.target.checked)} />Send an email if WhatsApp delivery fails</label>}
    <div className="flex gap-2">{connection?.connected ? <button disabled={busy} onClick={disconnect} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">Disconnect</button> : <button disabled={busy || !connection?.phaseReady} onClick={connect} className="rounded-lg bg-emerald-700 px-3 py-2 text-sm font-medium text-white disabled:opacity-50">{busy ? "Connecting…" : "Connect WhatsApp Business"}</button>}</div>
    {message && <p role="status" className="text-sm text-slate-600">{message}</p>}
  </section>;
}
