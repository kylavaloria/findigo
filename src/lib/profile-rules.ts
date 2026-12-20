/** Name and username rules, shared by setup, editing and the live check. */
const RESERVED = new Set(["admin", "findigo", "support", "help", "me", "developers", "settings", "stellar", "official", "staff"]);

export function checkUsername(raw: string): { ok: true; username: string } | { ok: false; error: string } {
  const u = raw.trim().replace(/^@/, "").toLowerCase();
  if (!/^[a-z0-9_]{3,20}$/.test(u)) return { ok: false, error: "Use 3–20 letters, numbers or _." };
  if (RESERVED.has(u)) return { ok: false, error: "That username isn’t available." };
  return { ok: true, username: u };
}

export function checkName(raw: string): { ok: true; name: string } | { ok: false; error: string } {
  const n = raw.trim().replace(/\s+/g, " ");
  if (!n) return { ok: false, error: "Add your name." };
  if (n.length > 50) return { ok: false, error: "Keep your name under 50 characters." };
  return { ok: true, name: n };
}

export function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}
