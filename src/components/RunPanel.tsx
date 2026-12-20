"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { fundAction, refreshAction, returnAction, signAction, type RunView } from "@/app/actions";
import { friendlyError } from "@/lib/errors";
import { signTx } from "@/lib/wallet";
import { AlertIcon, CheckIcon, ExternalIcon, Spinner } from "./icons";
import { StatusPill } from "./StatusPill";

const EXPLORER = "https://stellar.expert/explorer/testnet/tx/";

/**
 * Drives one run through whatever its provider needs next: a wallet approval
 * (REST/MCP providers), a visit to the provider's own page (hosted), or a
 * status check. The same panel works for every provider.
 */
export function RunPanel({
  run: initial,
  wallet,
  providerName,
  returnLabel,
  onChange,
}: {
  run: RunView;
  wallet: string;
  providerName: string;
  returnLabel?: string;
  onChange?: (r: RunView) => void;
}) {
  const router = useRouter();
  const [run, setRun] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pasted, setPasted] = useState("");

  function update(r: RunView) {
    setRun(r);
    onChange?.(r);
    router.refresh();
  }

  async function act(label: string, fn: () => Promise<{ ok: true; run: RunView } | { ok: false; error: string }>) {
    setError(null);
    setBusy(label);
    try {
      const r = await fn();
      if (!r.ok) throw new Error(r.error);
      update(r.run);
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(null);
    }
  }

  async function approve() {
    await act("Approve in Varial…", async () => {
      const signed = await signTx(run.pending_xdr!, wallet);
      if ("error" in signed) {
        return { ok: false, error: signed.error.kind === "declined" ? "You declined in Varial. Nothing was sent." : signed.error.message };
      }
      setBusy("Sending to " + providerName + "…");
      return signAction(run.id, signed.signedXdr);
    });
  }

  async function fund() {
    setError(null);
    setBusy("Adding free test XLM…");
    const r = await fundAction();
    setBusy(null);
    if (!r.ok) setError(r.error);
  }

  const noFunds = /isn’t on the network|not on the network|Add free test XLM/i.test(`${run.note ?? ""} ${error ?? ""}`);

  return (
    <div className="stack" style={{ "--gap": "12px" } as React.CSSProperties}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <StatusPill
          status={run.phase === "awaiting_signature" || run.phase === "awaiting_user" ? "pending" : run.status}
          label={run.phase === "awaiting_signature" ? "Needs your approval" : run.phase === "awaiting_user" ? `Finish on ${providerName}` : undefined}
        />
        {run.phase === "done" && run.reference && run.status !== "succeeded" && run.status !== "failed" && (
          <button type="button" className="btn btn-sm" disabled={Boolean(busy)} onClick={() => act("Checking…", () => refreshAction(run.id))}>
            Check again
          </button>
        )}
      </div>

      {run.note && run.phase !== "awaiting_user" && (
        <p className={`note ${run.status === "failed" ? "note-red" : ""}`}>
          {run.status === "failed" ? <AlertIcon /> : null}
          <span style={{ wordBreak: "break-word" }}>
            {/^https:\/\/stellar\.expert\//.test(run.note) ? (
              <a href={run.note} target="_blank" rel="noopener noreferrer">
                View the transaction <ExternalIcon />
              </a>
            ) : (
              run.note
            )}
          </span>
        </p>
      )}

      {run.phase === "awaiting_signature" && (
        <button type="button" className="btn btn-primary" onClick={approve} disabled={Boolean(busy)}>
          {busy ? <Spinner /> : null}
          {busy ?? "Approve in Varial"}
        </button>
      )}

      {run.phase === "awaiting_user" && (
        <div className="stack" style={{ "--gap": "10px" } as React.CSSProperties}>
          <a className="btn btn-primary" href={run.open_url!} target="_blank" rel="noopener noreferrer">
            Open {providerName} <ExternalIcon />
          </a>
          <div className="field">
            <label className="label" htmlFor={`ret-${run.id}`}>
              {returnLabel ?? run.note ?? "Paste what you got"}
            </label>
            <div className="row" style={{ flexWrap: "nowrap" }}>
              <input id={`ret-${run.id}`} className="input" value={pasted} onChange={(e) => setPasted(e.target.value)} placeholder="https://…" />
              <button
                type="button"
                className="btn"
                disabled={!pasted.trim() || Boolean(busy)}
                onClick={() => act("Checking…", () => returnAction(run.id, pasted))}
              >
                {busy ? <Spinner /> : "Done"}
              </button>
            </div>
          </div>
        </div>
      )}

      {(run.reference || run.tx_hash) && run.phase === "done" && (
        <dl className="stack" style={{ "--gap": "4px", margin: 0 } as React.CSSProperties}>
          {run.reference && (
            <div>
              <dt className="help">Reference</dt>
              <dd className="mono" style={{ margin: 0 }}>
                {run.reference}
              </dd>
            </div>
          )}
          {run.tx_hash && (
            <div>
              <dt className="help">Stellar transaction</dt>
              <dd style={{ margin: 0 }}>
                <a className="mono" href={EXPLORER + run.tx_hash} target="_blank" rel="noopener noreferrer">
                  {run.tx_hash.slice(0, 16)}… <ExternalIcon size={13} />
                </a>
              </dd>
            </div>
          )}
        </dl>
      )}

      {run.status === "succeeded" && run.phase === "done" && (
        <p className="note note-green">
          <CheckIcon color="#148A5B" /> <span>Done with {providerName}.</span>
        </p>
      )}

      {error && (
        <p className="note note-red" role="alert">
          <AlertIcon />
          <span>{error}</span>
        </p>
      )}
      {noFunds && (
        <button type="button" className="btn btn-sm" onClick={fund} disabled={Boolean(busy)} style={{ alignSelf: "flex-start" }}>
          Add free test XLM to my wallet
        </button>
      )}
    </div>
  );
}
