"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { deleteService, registerProvider, reviewProvider, saveSecret, saveService, toggleService, updateProvider } from "@/app/developers/actions";
import { friendlyError } from "@/lib/errors";
import { TEMPLATES } from "@/lib/templates";
import { AlertIcon, CheckIcon, Spinner } from "../icons";

type R = { ok: true; message?: string } | { ok: false; error: string };

function useAction() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function run(fn: () => Promise<R | void>) {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fn();
      if (r && !r.ok) setMsg({ ok: false, text: r.error });
      else {
        if (r?.message) setMsg({ ok: true, text: r.message });
        router.refresh();
      }
    } catch (e) {
      if ((e as { digest?: string })?.digest?.startsWith("NEXT_REDIRECT")) throw e;
      setMsg({ ok: false, text: friendlyError(e) });
    } finally {
      setBusy(false);
    }
  }
  const note = msg && (
    <p className={`note ${msg.ok ? "note-green" : "note-red"}`} role={msg.ok ? "status" : "alert"}>
      {msg.ok ? <CheckIcon color="#148A5B" /> : <AlertIcon />}
      <span style={{ whiteSpace: "pre-wrap" }}>{msg.text}</span>
    </p>
  );
  return { busy, run, note };
}

export function ProviderForm({ provider }: { provider?: { id: string; name: string; description: string; website: string | null } }) {
  const [v, setV] = useState({ name: provider?.name ?? "", description: provider?.description ?? "", website: provider?.website ?? "" });
  const { busy, run, note } = useAction();
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        void run(() => (provider ? updateProvider(provider.id, v) : registerProvider(v)));
      }}
    >
      <div className="field">
        <label className="label" htmlFor="p-name">
          App name
        </label>
        <input id="p-name" className="input" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />
      </div>
      <div className="field">
        <label className="label" htmlFor="p-desc">
          What it does
        </label>
        <textarea id="p-desc" className="textarea" style={{ minHeight: 90 }} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} />
      </div>
      <div className="field">
        <label className="label" htmlFor="p-web">
          Website
        </label>
        <input id="p-web" className="input" placeholder="https://" value={v.website} onChange={(e) => setV({ ...v, website: e.target.value })} />
      </div>
      {note}
      <button className="btn btn-primary" disabled={busy} style={{ alignSelf: "flex-start" }}>
        {busy ? <Spinner /> : null} {provider ? "Save" : "Register app"}
      </button>
    </form>
  );
}

export function SecretForm({ providerId, hint }: { providerId: string; hint: string | null }) {
  const [value, setValue] = useState("");
  const { busy, run, note } = useAction();
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        void run(async () => {
          const r = await saveSecret(providerId, value);
          if (r.ok) setValue("");
          return r;
        });
      }}
    >
      <p className="help">
        {hint ? (
          <>
            Saved key: <span className="mono">{hint}</span>. Save a new one to replace it.
          </>
        ) : (
          "No key saved. Connectors send it in the header you set as authHeader."
        )}
      </p>
      <div className="row" style={{ flexWrap: "nowrap" }}>
        <label htmlFor="secret" className="visually-hidden">
          API key
        </label>
        <input id="secret" className="input" type="password" autoComplete="off" value={value} onChange={(e) => setValue(e.target.value)} placeholder="Paste API key" />
        <button className="btn" disabled={busy || !value}>
          {busy ? <Spinner /> : "Save key"}
        </button>
      </div>
      {note}
    </form>
  );
}

export function ServiceEditor({
  providerId,
  service,
}: {
  providerId: string;
  service?: { id: string; slug: string; enabled: boolean; json: string; invalid?: boolean };
}) {
  const [json, setJson] = useState(service?.json ?? JSON.stringify(TEMPLATES.rest, null, 2));
  const { busy, run, note } = useAction();
  return (
    <div className="stack">
      {!service && (
        <div className="row">
          <span className="help">Start from:</span>
          {(["rest", "mcp", "hosted"] as const).map((t) => (
            <button key={t} type="button" className="btn btn-sm" onClick={() => setJson(JSON.stringify(TEMPLATES[t], null, 2))}>
              {t === "rest" ? "REST API" : t === "mcp" ? "MCP server" : "Hosted page"}
            </button>
          ))}
        </div>
      )}
      {service?.invalid && (
        <p className="note note-red">
          <AlertIcon />
          <span>The stored definition no longer passes the service contract, so it’s hidden. Fix and save it.</span>
        </p>
      )}
      <label className="visually-hidden" htmlFor={`json-${service?.id ?? "new"}`}>
        Service definition (JSON)
      </label>
      <textarea id={`json-${service?.id ?? "new"}`} className="textarea code" spellCheck={false} value={json} onChange={(e) => setJson(e.target.value)} />
      {note}
      <div className="row">
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => run(() => saveService(providerId, service?.id ?? null, "", json))}>
          {busy ? <Spinner /> : null} {service ? "Save changes" : "Add service"}
        </button>
        {service && (
          <>
            <button type="button" className="btn" disabled={busy} onClick={() => run(() => toggleService(providerId, service.id, !service.enabled))}>
              {service.enabled ? "Turn off" : "Turn on"}
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              disabled={busy}
              onClick={() => {
                if (confirmDelete(service.slug)) void run(() => deleteService(providerId, service.id));
              }}
            >
              Delete
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function confirmDelete(slug: string): boolean {
  return typeof window !== "undefined" && window.prompt(`Type ${slug} to delete this service.`) === slug;
}

export function ReviewControls({ providerId, status }: { providerId: string; status: string }) {
  const [note, setNote] = useState("");
  const { busy, run, note: msg } = useAction();
  const options: ["approved" | "rejected" | "suspended" | "pending", string][] = [
    ["approved", "Approve"],
    ["rejected", "Reject"],
    ["suspended", "Suspend"],
    ["pending", "Back to pending"],
  ];
  return (
    <div className="stack" style={{ "--gap": "8px" } as React.CSSProperties}>
      <input className="input" aria-label="Note to the provider" placeholder="Note to the provider (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
      <div className="row" style={{ "--gap": "6px" } as React.CSSProperties}>
        {options
          .filter(([s]) => s !== status)
          .map(([s, label]) => (
            <button key={s} type="button" className={`btn btn-sm ${s === "approved" ? "btn-primary" : ""}`} disabled={busy} onClick={() => run(() => reviewProvider(providerId, s, note))}>
              {label}
            </button>
          ))}
      </div>
      {msg}
    </div>
  );
}
