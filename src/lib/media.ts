/** Public URL of an uploaded image in the "media" bucket. */
export function mediaUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  // Images that ship with the site (sample listings) are stored as "/samples/…".
  if (path.startsWith("/samples/")) return path;
  const base = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL ?? "").replace(/\/$/, "");
  return base ? `${base}/storage/v1/object/public/media/${path.split("/").map(encodeURIComponent).join("/")}` : null;
}

export const xlm = (n: number | string) => {
  const v = Number(n);
  return `${v.toLocaleString("en-US", { maximumFractionDigits: v < 10 ? 2 : 0 })} XLM`;
};
