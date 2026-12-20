"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import {
  deleteCollection,
  deliverOrder,
  moderateListing,
  registerApp,
  reviewApp,
  saveCollection,
  saveListing,
  saveWebhook,
  setListingStatus,
  setLogo,
  updateApp,
  uploadImage,
} from "@/app/developers/actions";
import { CATEGORIES } from "@/lib/categories";
import { friendlyError } from "@/lib/errors";
import { AlertIcon, CheckIcon, Spinner } from "./icons";

type R = { ok: true; message?: string } | { ok: false; error: string };

function useRun() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function run<T extends R>(fn: () => Promise<T | void>): Promise<T | void> {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fn();
      if (r && !r.ok) setMsg({ ok: false, text: r.error });
      else {
        if (r?.message) setMsg({ ok: true, text: r.message });
        router.refresh();
      }
      return r;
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
      <span>{msg.text}</span>
    </p>
  );
  return { busy, run, note };
}

function Field({ id, label, help, children }: { id: string; label: string; help?: string; children: React.ReactNode }) {
  return (
    <div className="field">
      <label className="label" htmlFor={id}>
        {label}
      </label>
      {children}
      {help && <p className="help">{help}</p>}
    </div>
  );
}

type AppValues = { name: string; tagline: string; description: string; category: string; website: string; payout_wallet: string };

export function AppForm({ appId, initial }: { appId?: string; initial?: Partial<AppValues> }) {
  const [v, setV] = useState<AppValues>({
    name: initial?.name ?? "",
    tagline: initial?.tagline ?? "",
    description: initial?.description ?? "",
    category: initial?.category ?? "shop",
    website: initial?.website ?? "",
    payout_wallet: initial?.payout_wallet ?? "",
  });
  const { busy, run, note } = useRun();
  const set = (k: keyof AppValues) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setV({ ...v, [k]: e.target.value });
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        void run(() => (appId ? updateApp(appId, v) : registerApp(v)));
      }}
    >
      <Field id="a-name" label="App name">
        <input id="a-name" className="input" value={v.name} onChange={set("name")} />
      </Field>
      <Field id="a-tag" label="Tagline" help="One line people see first, in plain words.">
        <input id="a-tag" className="input" maxLength={120} value={v.tagline} onChange={set("tagline")} placeholder="Handmade bags, paid in XLM" />
      </Field>
      <Field id="a-cat" label="Category">
        <select id="a-cat" className="select" value={v.category} onChange={set("category")}>
          {CATEGORIES.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
      </Field>
      <Field id="a-desc" label="What it does" help="Explain it for someone new to web3. No jargon.">
        <textarea id="a-desc" className="textarea" maxLength={600} value={v.description} onChange={set("description")} />
      </Field>
      <Field id="a-web" label="Website (optional)">
        <input id="a-web" className="input" placeholder="https://" value={v.website} onChange={set("website")} />
      </Field>
      <Field id="a-pay" label="Payout wallet" help="Buyers pay this Stellar address directly. Leave empty to use the wallet you’re signed in with.">
        <input id="a-pay" className="input mono" placeholder="G…" value={v.payout_wallet} onChange={set("payout_wallet")} />
      </Field>
      {note}
      <button className="btn btn-primary" disabled={busy} style={{ alignSelf: "flex-start" }}>
        {busy ? <Spinner /> : null} {appId ? "Save" : "Register app"}
      </button>
    </form>
  );
}

function ImagePicker({ appId, onUploaded, label, uid }: { appId: string; onUploaded: (path: string) => void; label: string; uid: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="stack" style={{ "--gap": "6px" } as React.CSSProperties}>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="visually-hidden"
        id={`img-${uid}`}
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          setBusy(true);
          setError(null);
          const fd = new FormData();
          fd.append("file", f);
          try {
            const r = await uploadImage(appId, fd);
            if (!r.ok) setError(r.error);
            else onUploaded(r.path);
          } catch (err) {
            setError(friendlyError(err));
          } finally {
            setBusy(false);
            if (input.current) input.current.value = "";
          }
        }}
      />
      <label htmlFor={`img-${uid}`} className="btn btn-sm" style={{ alignSelf: "flex-start", cursor: "pointer" }}>
        {busy ? <Spinner /> : null} {label}
      </label>
      {error && <p className="help" style={{ color: "var(--red)" }}>{error}</p>}
    </div>
  );
}

export function LogoUpload({ appId }: { appId: string }) {
  const { run, note } = useRun();
  return (
    <div className="stack" style={{ "--gap": "6px" } as React.CSSProperties}>
      <ImagePicker appId={appId} uid="logo" label="Upload logo" onUploaded={(p) => void run(() => setLogo(appId, p))} />
      {note}
    </div>
  );
}

type ListingValues = { title: string; kind: "product" | "service"; category: string; summary: string; description: string; price_xlm: string; image_paths: string[]; escrow: boolean };

export function ListingEditor({
  appId,
  listingId,
  initial,
  mediaBase,
  onDone,
}: {
  appId: string;
  listingId?: string;
  initial?: Partial<ListingValues>;
  mediaBase: string;
  onDone?: () => void;
}) {
  const [v, setV] = useState<ListingValues>({
    title: initial?.title ?? "",
    kind: initial?.kind ?? "product",
    category: initial?.category ?? "shop",
    summary: initial?.summary ?? "",
    description: initial?.description ?? "",
    price_xlm: initial?.price_xlm ?? "",
    image_paths: initial?.image_paths ?? [],
    escrow: initial?.escrow ?? false,
  });
  const { busy, run, note } = useRun();
  const set = (k: keyof ListingValues) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setV({ ...v, [k]: e.target.value });
  const id = listingId ?? "new";
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        const r = await run(() => saveListing(appId, listingId ?? null, v));
        if (r?.ok && !listingId) {
          setV({ title: "", kind: v.kind, category: v.category, summary: "", description: "", price_xlm: "", image_paths: [], escrow: v.escrow });
          onDone?.();
        }
      }}
    >
      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(220px, 100%), 1fr))" }}>
        <Field id={`l-title-${id}`} label="Title">
          <input id={`l-title-${id}`} className="input" maxLength={100} value={v.title} onChange={set("title")} />
        </Field>
        <Field id={`l-price-${id}`} label="Price (XLM)">
          <input id={`l-price-${id}`} className="input" inputMode="decimal" value={v.price_xlm} onChange={set("price_xlm")} placeholder="25" />
        </Field>
        <Field id={`l-kind-${id}`} label="Type">
          <select id={`l-kind-${id}`} className="select" value={v.kind} onChange={set("kind")}>
            <option value="product">Product</option>
            <option value="service">Service</option>
          </select>
        </Field>
        <Field id={`l-cat-${id}`} label="Category">
          <select id={`l-cat-${id}`} className="select" value={v.category} onChange={set("category")}>
            {CATEGORIES.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
      </div>
      {v.kind === "service" && (
        <label className="check" htmlFor={`l-esc-${id}`}>
          <input id={`l-esc-${id}`} type="checkbox" checked={v.escrow} onChange={(e) => setV({ ...v, escrow: e.target.checked })} />
          <span>
            <strong>Hold payment in escrow</strong>
            <span className="help" style={{ display: "block" }}>
              The buyer pays into a Trustless Work escrow in USDC. You get it when they confirm delivery; Findigo settles disputes. Your payout wallet needs USDC set up (Profile tab).
            </span>
          </span>
        </label>
      )}
      <Field id={`l-sum-${id}`} label="Short summary" help="Shown under the title.">
        <input id={`l-sum-${id}`} className="input" maxLength={160} value={v.summary} onChange={set("summary")} />
      </Field>
      <Field id={`l-desc-${id}`} label="Details" help="What’s included, how and when you deliver, anything a buyer should know.">
        <textarea id={`l-desc-${id}`} className="textarea" maxLength={3000} value={v.description} onChange={set("description")} />
      </Field>
      <div className="stack" style={{ "--gap": "8px" } as React.CSSProperties}>
        <span className="label">Photos</span>
        {v.image_paths.length > 0 && (
          <div className="row">
            {v.image_paths.map((p) => (
              <span key={p} style={{ position: "relative" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.startsWith("/samples/") ? p : `${mediaBase}/${p}`} alt="" width={84} height={64} style={{ width: 84, height: 64, objectFit: "cover", borderRadius: 10 }} />
                <button
                  type="button"
                  aria-label="Remove photo"
                  onClick={() => setV({ ...v, image_paths: v.image_paths.filter((x) => x !== p) })}
                  style={{ position: "absolute", top: -6, right: -6, width: 22, height: 22, borderRadius: "50%", border: 0, background: "var(--ink)", color: "#fff", cursor: "pointer" }}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
        {v.image_paths.length < 6 && <ImagePicker appId={appId} uid={`photo-${id}`} label="Add photo" onUploaded={(p) => setV((cur) => ({ ...cur, image_paths: [...cur.image_paths, p] }))} />}
      </div>
      {note}
      <button className="btn btn-primary" disabled={busy} style={{ alignSelf: "flex-start" }}>
        {busy ? <Spinner /> : null} {listingId ? "Save changes" : "Add listing"}
      </button>
    </form>
  );
}

export function ListingStatusButtons({ appId, listingId, status }: { appId: string; listingId: string; status: string }) {
  const { busy, run } = useRun();
  return (
    <div className="row" style={{ "--gap": "6px" } as React.CSSProperties}>
      <button type="button" className="btn btn-sm" disabled={busy} onClick={() => run(() => setListingStatus(appId, listingId, status === "active" ? "hidden" : "active"))}>
        {status === "active" ? "Hide" : "Show"}
      </button>
      <button
        type="button"
        className="btn btn-sm btn-ghost"
        disabled={busy}
        onClick={() => {
          if (window.confirm("Remove this listing? Past orders keep their receipts.")) void run(() => setListingStatus(appId, listingId, "removed"));
        }}
      >
        Remove
      </button>
    </div>
  );
}

export function DeliverForm({ appId, orderId }: { appId: string; orderId: string }) {
  const [note, setNote] = useState("");
  const { busy, run, note: msg } = useRun();
  return (
    <form
      className="stack"
      style={{ "--gap": "8px" } as React.CSSProperties}
      onSubmit={(e) => {
        e.preventDefault();
        void run(() => deliverOrder(appId, orderId, note));
      }}
    >
      <textarea className="textarea" style={{ minHeight: 60 }} placeholder="Message to the buyer: tracking, download link, booking details…" value={note} onChange={(e) => setNote(e.target.value)} />
      {msg}
      <button className="btn btn-sm btn-primary" disabled={busy} style={{ alignSelf: "flex-start" }}>
        {busy ? <Spinner /> : null} Mark as delivered
      </button>
    </form>
  );
}

export function WebhookForm({ appId, url, hint }: { appId: string; url: string; hint: string | null }) {
  const [value, setValue] = useState(url);
  const [secret, setSecret] = useState<string | null>(null);
  const { busy, run, note } = useRun();
  async function save(rotate: boolean) {
    const r = await run(() => saveWebhook(appId, value, rotate));
    if (r && r.ok && "secret" in r && r.secret) setSecret(r.secret);
  }
  return (
    <div className="stack">
      <Field id="wh" label="Webhook URL" help="Findigo POSTs every paid order here as JSON, signed with your secret in the x-findigo-signature header (HMAC-SHA256 of the body).">
        <input id="wh" className="input" placeholder="https://your-app.com/findigo/orders" value={value} onChange={(e) => setValue(e.target.value)} />
      </Field>
      {hint && !secret && <p className="help">Signing secret saved: {hint}</p>}
      {secret && (
        <p className="note note-amber">
          <span>
            Your signing secret (shown once, copy it now): <code className="mono">{secret}</code>
          </span>
        </p>
      )}
      {note}
      <div className="row">
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => save(false)}>
          {busy ? <Spinner /> : null} Save webhook
        </button>
        {hint && (
          <button type="button" className="btn" disabled={busy} onClick={() => save(true)}>
            New secret
          </button>
        )}
      </div>
    </div>
  );
}

// ---------- admin ----------

export function ReviewControls({ appId, status }: { appId: string; status: string }) {
  const [text, setText] = useState("");
  const { busy, run, note } = useRun();
  const options: ["approved" | "rejected" | "suspended" | "pending", string][] = [
    ["approved", "Approve"],
    ["rejected", "Reject"],
    ["suspended", "Suspend"],
    ["pending", "Back to pending"],
  ];
  return (
    <div className="stack" style={{ "--gap": "8px" } as React.CSSProperties}>
      <input className="input" aria-label="Note to the developer" placeholder="Note to the developer (optional)" value={text} onChange={(e) => setText(e.target.value)} />
      <div className="row" style={{ "--gap": "6px" } as React.CSSProperties}>
        {options
          .filter(([s]) => s !== status)
          .map(([s, label]) => (
            <button key={s} type="button" className={`btn btn-sm ${s === "approved" ? "btn-primary" : ""}`} disabled={busy} onClick={() => run(() => reviewApp(appId, s, text))}>
              {label}
            </button>
          ))}
      </div>
      {note}
    </div>
  );
}

export function ModerateButtons({ listingId, status }: { listingId: string; status: string }) {
  const { busy, run } = useRun();
  return (
    <div className="row" style={{ "--gap": "6px" } as React.CSSProperties}>
      {status !== "active" && (
        <button type="button" className="btn btn-sm" disabled={busy} onClick={() => run(() => moderateListing(listingId, "active"))}>
          Restore
        </button>
      )}
      {status === "active" && (
        <button type="button" className="btn btn-sm" disabled={busy} onClick={() => run(() => moderateListing(listingId, "hidden"))}>
          Hide
        </button>
      )}
    </div>
  );
}

export function CollectionEditor({
  collection,
  listings,
}: {
  collection?: { id: string; title: string; description: string; listing_ids: string[]; position: number; published: boolean };
  listings: { id: string; title: string; app: string }[];
}) {
  const [v, setV] = useState({
    title: collection?.title ?? "",
    description: collection?.description ?? "",
    listing_ids: collection?.listing_ids ?? [],
    position: collection?.position ?? 0,
    published: collection?.published ?? true,
  });
  const { busy, run, note } = useRun();
  const toggle = (id: string) => setV({ ...v, listing_ids: v.listing_ids.includes(id) ? v.listing_ids.filter((x) => x !== id) : [...v.listing_ids, id] });
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        void run(() => saveCollection(collection?.id ?? null, v));
      }}
    >
      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(220px, 100%), 1fr))" }}>
        <Field id={`c-t-${collection?.id ?? "new"}`} label="Title">
          <input id={`c-t-${collection?.id ?? "new"}`} className="input" value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} placeholder="Your first week in web3" />
        </Field>
        <Field id={`c-p-${collection?.id ?? "new"}`} label="Order on home">
          <input id={`c-p-${collection?.id ?? "new"}`} className="input" inputMode="numeric" value={v.position} onChange={(e) => setV({ ...v, position: Number(e.target.value) || 0 })} />
        </Field>
      </div>
      <Field id={`c-d-${collection?.id ?? "new"}`} label="Description">
        <input id={`c-d-${collection?.id ?? "new"}`} className="input" value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} />
      </Field>
      <fieldset className="stack" style={{ border: "1px solid var(--line)", borderRadius: 12, padding: 12, "--gap": "6px", maxHeight: 220, overflowY: "auto" } as React.CSSProperties}>
        <legend className="label">Listings ({v.listing_ids.length})</legend>
        {listings.length === 0 && <p className="help">No active listings yet.</p>}
        {listings.map((l) => (
          <label key={l.id} className="row" style={{ "--gap": "8px", cursor: "pointer" } as React.CSSProperties}>
            <input type="checkbox" checked={v.listing_ids.includes(l.id)} onChange={() => toggle(l.id)} />
            <span>
              {l.title} <span className="help">· {l.app}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <label className="row" style={{ "--gap": "8px" } as React.CSSProperties}>
        <input type="checkbox" checked={v.published} onChange={(e) => setV({ ...v, published: e.target.checked })} /> Show on the home page
      </label>
      {note}
      <div className="row">
        <button className="btn btn-primary" disabled={busy}>
          {busy ? <Spinner /> : null} {collection ? "Save" : "Create collection"}
        </button>
        {collection && (
          <button
            type="button"
            className="btn btn-ghost"
            disabled={busy}
            onClick={() => {
              if (window.confirm("Delete this collection?")) void run(() => deleteCollection(collection.id));
            }}
          >
            Delete
          </button>
        )}
      </div>
    </form>
  );
}
