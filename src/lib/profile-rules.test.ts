import { describe, expect, it } from "vitest";
import { checkName, checkUsername, initials } from "./profile-rules";

describe("profile rules", () => {
  it("normalizes usernames", () => {
    expect(checkUsername(" @Juan_DC ")).toEqual({ ok: true, username: "juan_dc" });
  });
  it("rejects bad or reserved usernames", () => {
    expect(checkUsername("ab").ok).toBe(false);
    expect(checkUsername("juan.dc").ok).toBe(false);
    expect(checkUsername("a".repeat(21)).ok).toBe(false);
    expect(checkUsername("Admin").ok).toBe(false);
  });
  it("cleans names", () => {
    expect(checkName("  Juan   dela Cruz ")).toEqual({ ok: true, name: "Juan dela Cruz" });
    expect(checkName("   ").ok).toBe(false);
    expect(checkName("x".repeat(51)).ok).toBe(false);
  });
  it("makes initials", () => {
    expect(initials("juan dela cruz")).toBe("JD");
  });
});
