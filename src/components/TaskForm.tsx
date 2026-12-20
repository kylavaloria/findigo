"use client";

import { useState } from "react";
import { createTask } from "@/app/actions";
import { friendlyError } from "@/lib/errors";
import type { Field } from "@/lib/service-contract";
import { AlertIcon, ArrowRight, Spinner } from "./icons";

export function TaskForm({ taskKey, fields }: { taskKey: string; fields: Field[] }) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await createTask(taskKey, values);
      if (r && !r.ok) throw new Error(r.error);
    } catch (err) {
      // redirect() surfaces as a thrown navigation signal; let it through
      if ((err as { digest?: string })?.digest?.startsWith("NEXT_REDIRECT")) throw err;
      setError(friendlyError(err));
      setBusy(false);
    }
  }

  return (
    <form className="stack" onSubmit={submit}>
      {fields.map((f) => (
        <div className="field" key={f.key}>
          <label className="label" htmlFor={f.key}>
            {f.label}
          </label>
          <input
            id={f.key}
            className="input"
            inputMode={f.type === "number" ? "decimal" : undefined}
            placeholder={f.placeholder}
            value={values[f.key] ?? ""}
            onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
          />
        </div>
      ))}
      {error && (
        <p className="note note-red" role="alert">
          <AlertIcon />
          <span>{error}</span>
        </p>
      )}
      <button className="btn btn-primary" type="submit" disabled={busy} style={{ alignSelf: "flex-start" }}>
        {busy ? <Spinner /> : null} Start {!busy && <ArrowRight />}
      </button>
    </form>
  );
}
