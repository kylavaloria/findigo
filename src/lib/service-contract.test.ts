import { describe, expect, it } from "vitest";
import { connectorSchema, fill, normalizeStatus, pick, readInputs, serviceDefinitionSchema } from "./service-contract";

const ctx = { input: { amount: 25, title: "Room 4B" }, user: { wallet: "GABC" }, reference: "C123", secret: { key: "s3cret" } };

describe("fill", () => {
  it("keeps the type of a value that is a single token", () => {
    expect(fill("{{input.amount}}", ctx)).toBe(25);
    expect(fill({ signer: "{{user.wallet}}", n: "{{input.amount}}" }, ctx)).toEqual({ signer: "GABC", n: 25 });
  });

  it("joins tokens inside text", () => {
    expect(fill("Deposit for {{input.title}} ({{input.amount}} USDC)", ctx)).toBe("Deposit for Room 4B (25 USDC)");
    expect(fill(["/escrow/{{reference}}"], ctx)).toEqual(["/escrow/C123"]);
  });

  it("leaves unknown tokens empty instead of leaking template text", () => {
    expect(fill("x{{input.missing}}y", ctx)).toBe("xy");
    expect(fill("{{nope.thing}}", ctx)).toBeUndefined();
  });
});

describe("pick", () => {
  it("reads nested paths and array indexes", () => {
    expect(pick({ a: { b: [{ c: 1 }] } }, "a.b.0.c")).toBe(1);
    expect(pick({ a: null }, "a.b")).toBeUndefined();
    expect(pick({ a: 1 }, undefined)).toBeUndefined();
  });
});

describe("normalizeStatus", () => {
  it("maps provider words to the four platform statuses", () => {
    expect(normalizeStatus("SUCCESS")).toBe("succeeded");
    expect(normalizeStatus("Completed")).toBe("succeeded");
    expect(normalizeStatus("FAILED")).toBe("failed");
    expect(normalizeStatus("Pending")).toBe("pending");
    expect(normalizeStatus("")).toBe("unknown");
    expect(normalizeStatus("mystery")).toBe("unknown");
  });
});

describe("readInputs", () => {
  const fields = [
    { key: "amount", label: "Amount", type: "number" as const, required: true },
    { key: "to", label: "Recipient", type: "address" as const, required: true },
    { key: "note", label: "Note", type: "text" as const, required: false },
  ];

  it("coerces numbers and checks addresses", () => {
    const r = readInputs(fields, { amount: "12.5", to: "G".padEnd(56, "A") });
    expect(r).toEqual({ ok: true, input: { amount: 12.5, to: "G".padEnd(56, "A") } });
  });

  it("explains what's wrong", () => {
    expect(readInputs(fields, { amount: "-1", to: "x" })).toEqual({ ok: false, error: "Amount must be a number above 0." });
    expect(readInputs(fields, { amount: "1", to: "x" })).toEqual({ ok: false, error: "Recipient must be a Stellar address (G…)." });
    expect(readInputs(fields, { to: "x" })).toEqual({ ok: false, error: "Amount is required." });
  });
});

describe("service definitions", () => {
  it("accepts each connector type", () => {
    expect(connectorSchema.safeParse({ type: "rest", baseUrl: "https://api.x.com", prepare: { path: "/a" } }).success).toBe(true);
    expect(connectorSchema.safeParse({ type: "mcp", url: "https://x.com/mcp", tools: { prepare: "build" } }).success).toBe(true);
    expect(connectorSchema.safeParse({ type: "hosted", url: "https://x.com/new" }).success).toBe(true);
    expect(connectorSchema.safeParse({ type: "ftp", url: "x" }).success).toBe(false);
  });

  it("needs at least one action", () => {
    expect(serviceDefinitionSchema.safeParse({ name: "S", category: "Payments", summary: "s", actions: [] }).success).toBe(false);
  });
});
