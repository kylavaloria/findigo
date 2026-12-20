"use client";

import { useState } from "react";
import { startAction, type RunView } from "@/app/actions";
import { friendlyError } from "@/lib/errors";
import type { Field } from "@/lib/service-contract";
import { AlertIcon, ArrowRight, Spinner } from "./icons";
import { RunPanel } from "./RunPanel";

export function ActionForm({
  serviceId,
  actionKey,
  fields,
  wallet,
  providerName,
  returnLabel,
  back,
  cta,
}: {
  serviceId: string;
  actionKey: string;
  fields: Field[];
  wallet: string;
  providerName: string;
  returnLabel?: string;
  back: string;
  cta: string;
}) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [run, setRun] = useState<RunView | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const r = await startAction(serviceId, actionKey, values, crypto.randomUUID(), back);
      if (!r.ok) throw new Error(r.error);
      setRun(r.run);
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  if (run) {
    return (
      <div className="stack">
        <RunPanel run={run} wallet={wallet} providerName={providerName} returnLabel={returnLabel} />
        <button type="button" className="link-button" style={{ alignSelf: "flex-start" }} onClick={() => setRun(null)}>
          Start another
        </button>
      </div>
    );
  }

  return (
    <form className="stack" onSubmit={start}>
      {fields.map((f) => (
        <div className="field" key={f.key}>
          <label className="label" htmlFor={`${actionKey}-${f.key}`}>
            {f.label} {!f.required && <span className="help">(optional)</span>}
          </label>
          {f.type === "textarea" ? (
            <textarea
              id={`${actionKey}-${f.key}`}
              className="textarea"
              value={values[f.key] ?? ""}
              placeholder={f.placeholder}
              onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
            />
          ) : (
            <input
              id={`${actionKey}-${f.key}`}
              className="input"
              inputMode={f.type === "number" ? "decimal" : undefined}
              value={values[f.key] ?? ""}
              placeholder={f.placeholder}
              onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
            />
          )}
          {f.help && <p className="help">{f.help}</p>}
        </div>
      ))}
      {error && (
        <p className="note note-red" role="alert">
          <AlertIcon />
          <span>{error}</span>
        </p>
      )}
      <button className="btn btn-primary" type="submit" disabled={busy} style={{ alignSelf: "flex-start" }}>
        {busy ? <Spinner /> : null} {cta} {!busy && <ArrowRight />}
      </button>
    </form>
  );
}
