"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createProfile, updateProfile, usernameAvailable } from "@/app/me/actions";
import { friendlyError } from "@/lib/errors";
import { disconnectWallet } from "@/lib/wallet";
import { AlertIcon, CheckIcon, Spinner } from "./icons";

export function ProfileForm({ initial, next }: { initial?: { name: string; username: string }; next?: string }) {
  const router = useRouter();
  const [name, setName] = useState(initial?.name ?? "");
  const [username, setUsername] = useState(initial?.username ?? "");
  const [check, setCheck] = useState<{ ok: boolean; message: string } | null>(null);
  const [err, setErr] = useState<{ field?: string; text: string } | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const setup = !initial;

  // Signed up with Google: start from the name on that account.
  useEffect(() => {
    if (!setup) return;
    try {
      const n = sessionStorage.getItem("fg_suggest_name");
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (n) setName((cur) => cur || n);
    } catch {}
  }, [setup]);

  useEffect(() => {
    const u = username.trim().replace(/^@/, "").toLowerCase();
    if (!u || u === initial?.username) return;
    const t = setTimeout(() => {
      usernameAvailable(u)
        .then(setCheck)
        .catch(() => setCheck(null));
    }, 400);
    return () => clearTimeout(t);
  }, [username, initial?.username]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setSaved(false);
    try {
      const r = setup ? await createProfile(name, username, next ?? "/") : await updateProfile(name, username);
      if (r && !r.ok) setErr({ field: r.field, text: r.error });
      else if (!setup) {
        setSaved(true);
        router.refresh();
      }
    } catch (e) {
      if ((e as { digest?: string })?.digest?.startsWith("NEXT_REDIRECT")) throw e;
      setErr({ text: friendlyError(e) });
    } finally {
      setBusy(false);
    }
  }

  const shownCheck = username.trim().replace(/^@/, "").toLowerCase() === initial?.username ? null : check;
  return (
    <form className="stack" onSubmit={submit}>
      <div className="field">
        <label className="label" htmlFor="p-name">
          Name
        </label>
        <input
          id="p-name"
          className="input"
          autoComplete="name"
          maxLength={50}
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-invalid={err?.field === "name" || undefined}
          placeholder="Juan dela Cruz"
        />
        <p className="help">Shown on your reviews and to apps you buy from.</p>
      </div>
      <div className="field">
        <label className="label" htmlFor="p-user">
          Username
        </label>
        <div className="input-prefix">
          <span aria-hidden>@</span>
          <input
            id="p-user"
            className="input"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={21}
            value={username}
            onChange={(e) => {
              setUsername(e.target.value.toLowerCase().replace(/\s/g, ""));
              setCheck(null);
            }}
            aria-invalid={err?.field === "username" || shownCheck?.ok === false || undefined}
            placeholder="juan_dc"
          />
        </div>
        <p className="help" style={shownCheck ? { color: shownCheck.ok ? "var(--green, #148A5B)" : "var(--red, #C2353B)" } : undefined}>
          {shownCheck?.message ?? "3–20 letters, numbers or _."}
        </p>
      </div>
      {err && (
        <p className="note note-red" role="alert">
          <AlertIcon />
          <span>{err.text}</span>
        </p>
      )}
      {saved && (
        <p className="note note-green" role="status">
          <CheckIcon color="#148A5B" />
          <span>Saved.</span>
        </p>
      )}
      <button className="btn btn-primary" disabled={busy || !name.trim() || !username.trim()} style={{ alignSelf: "flex-start" }}>
        {busy ? <Spinner /> : null} {setup ? "Continue" : "Save"}
      </button>
    </form>
  );
}

export function AccountMenu({ wallet, short, name, username }: { wallet: string; short: string; name?: string; username?: string }) {
  const router = useRouter();
  const ref = useRef<HTMLDetailsElement>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const close = (e: MouseEvent | KeyboardEvent) => {
      const d = ref.current;
      if (!d?.open) return;
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !d.contains(e.target as Node)) d.open = false;
    };
    document.addEventListener("click", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", close);
    };
  }, []);
  return (
    <details className="account-menu" ref={ref}>
      <summary className="pill pill-indigo" title={wallet} aria-label="Account menu">
        {name ? <span className="account-name">{name}</span> : null}
        <span className="mono">{short}</span>
        <span aria-hidden>▾</span>
      </summary>
      <div className="account-pop" role="menu">
        {username ? (
          <div className="account-head">
            <strong>{name}</strong>
            <span className="help">@{username}</span>
          </div>
        ) : null}
        <a role="menuitem" href={username ? "/me" : "/welcome"} onClick={() => ref.current && (ref.current.open = false)}>
          {username ? "My Profile" : "Finish your profile"}
        </a>
        <button
          type="button"
          role="menuitem"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await disconnectWallet();
            await fetch("/api/auth/logout", { method: "POST" });
            router.push("/");
            router.refresh();
          }}
        >
          Sign out
        </button>
      </div>
    </details>
  );
}
