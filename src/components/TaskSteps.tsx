"use client";

import { useState } from "react";
import { startTaskStep, type RunView } from "@/app/actions";
import { friendlyError } from "@/lib/errors";
import { AlertIcon, CheckIcon, Spinner } from "./icons";
import { RunPanel } from "./RunPanel";

export type StepInfo = {
  n: number;
  title: string;
  why: string;
  providerName: string;
  available: boolean;
  returnLabel?: string;
  run: RunView | null;
};

/** The task's steps in order; each step unlocks when the one before it is done. */
export function TaskSteps({ workflowRunId, steps, wallet }: { workflowRunId: string; steps: StepInfo[]; wallet: string }) {
  const [runs, setRuns] = useState<Record<number, RunView | null>>(Object.fromEntries(steps.map((s) => [s.n, s.run])));
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<{ n: number; msg: string } | null>(null);

  const doneUpTo = (n: number) => steps.filter((s) => s.n < n).every((s) => runs[s.n]?.status === "succeeded");

  async function start(n: number) {
    setError(null);
    setBusy(n);
    try {
      const r = await startTaskStep(workflowRunId, n, crypto.randomUUID());
      if (!r.ok) throw new Error(r.error);
      setRuns((prev) => ({ ...prev, [n]: r.run }));
    } catch (e) {
      setError({ n, msg: friendlyError(e) });
    } finally {
      setBusy(null);
    }
  }

  return (
    <ol className="steps">
      {steps.map((s) => {
        const run = runs[s.n];
        const done = run?.status === "succeeded";
        const unlocked = doneUpTo(s.n);
        const retry = run?.status === "failed";
        return (
          <li key={s.n} className="card step" style={{ opacity: unlocked || run ? 1 : 0.6 }}>
            <span className={`step-num ${done ? "done" : unlocked ? "current" : ""}`}>{done ? <CheckIcon size={16} /> : s.n}</span>
            <div className="stack" style={{ flex: 1, "--gap": "10px" } as React.CSSProperties}>
              <div>
                <h3 style={{ fontSize: 19 }}>{s.title}</h3>
                <p className="help">
                  with {s.providerName} · {s.why}
                </p>
              </div>
              {!s.available ? (
                <p className="note note-amber">
                  <span>{s.providerName} isn’t available right now.</span>
                </p>
              ) : run && !retry ? (
                <RunPanel run={run} wallet={wallet} providerName={s.providerName} returnLabel={s.returnLabel} onChange={(r) => setRuns((p) => ({ ...p, [s.n]: r }))} />
              ) : unlocked ? (
                <>
                  {retry && run && <RunPanel run={run} wallet={wallet} providerName={s.providerName} returnLabel={s.returnLabel} />}
                  <button type="button" className="btn btn-primary" onClick={() => start(s.n)} disabled={busy !== null} style={{ alignSelf: "flex-start" }}>
                    {busy === s.n ? <Spinner /> : null} {retry ? "Try again" : `Start with ${s.providerName}`}
                  </button>
                </>
              ) : (
                <p className="help">Unlocks after the step before it is done.</p>
              )}
              {error?.n === s.n && (
                <p className="note note-red" role="alert">
                  <AlertIcon />
                  <span>{error.msg}</span>
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
