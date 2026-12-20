import { describe, expect, it } from "vitest";
import { CATEGORIES, categoryName } from "./categories";
import { mediaUrl, xlm } from "./media";

describe("display helpers", () => {
  it("formats XLM amounts", () => {
    expect(xlm(2.5)).toBe("2.5 XLM");
    expect(xlm("1500")).toBe("1,500 XLM");
  });

  it("builds public image URLs and encodes each path part", () => {
    process.env.SUPABASE_URL = "https://x.supabase.co/";
    expect(mediaUrl("apps/1/a b.png")).toBe("https://x.supabase.co/storage/v1/object/public/media/apps/1/a%20b.png");
    expect(mediaUrl(null)).toBeNull();
  });

  it("names categories and has unique slugs", () => {
    expect(categoryName("shop")).toBe("Shop");
    expect(categoryName("nope")).toBe("Other");
    expect(new Set(CATEGORIES.map((c) => c.slug)).size).toBe(CATEGORIES.length);
  });
});
