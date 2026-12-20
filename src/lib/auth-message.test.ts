import { Keypair } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { buildSignInMessage, cavosMessageBytes, verifyCavosMessage } from "./auth-message";

describe("Cavos sign-in signatures", () => {
  const kp = Keypair.random();
  const message = buildSignInMessage({ address: kp.publicKey(), nonce: "a".repeat(32), origin: "https://findigo.test" });

  it("prefixes with the byte length (the message has non-ASCII text)", () => {
    const bytes = cavosMessageBytes(message);
    const len = Buffer.byteLength(message, "utf8");
    expect(bytes.subarray(0, 40).toString("utf8").startsWith(`Cavos Signed Message:\n${len}\n`)).toBe(true);
  });

  it("accepts the right key and rejects others", () => {
    const sig = Buffer.from(kp.sign(cavosMessageBytes(message))).toString("base64");
    expect(verifyCavosMessage(kp.publicKey(), message, sig)).toBe(true);
    expect(verifyCavosMessage(Keypair.random().publicKey(), message, sig)).toBe(false);
    expect(verifyCavosMessage(kp.publicKey(), message + "x", sig)).toBe(false);
  });
});
