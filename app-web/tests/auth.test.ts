import { describe, expect, it } from "vitest";
import nacl from "tweetnacl";
import bs58 from "bs58";
import { buildSignInMessage } from "@/lib/auth/message";
import { isValidWalletAddress, verifyWalletSignature } from "@/lib/auth/signature";
import { createSessionToken, readSessionToken } from "@/lib/auth/session";
import { verifyRequestSchema } from "@/lib/validation/auth";

const kp = nacl.sign.keyPair();
const wallet = bs58.encode(kp.publicKey);
const nonce = "0123456789abcdef0123456789abcdef";
const message = buildSignInMessage({
  wallet,
  nonce,
  expiresAt: "2026-11-29T12:00:00.000Z",
  cluster: "devnet",
});
const sign = (msg: string, secretKey = kp.secretKey) =>
  bs58.encode(nacl.sign.detached(new TextEncoder().encode(msg), secretKey));

describe("buildSignInMessage", () => {
  it("includes the nonce, wallet, network and expiry", () => {
    expect(message.startsWith(`Sign in to Solo Trade: nonce ${nonce}`)).toBe(true);
    expect(message).toContain(`Wallet: ${wallet}`);
    expect(message).toContain("Network: devnet");
    expect(message).toContain("Expires: 2026-11-29T12:00:00.000Z");
  });

  it("is deterministic", () => {
    const again = buildSignInMessage({
      wallet,
      nonce,
      expiresAt: "2026-11-29T12:00:00.000Z",
      cluster: "devnet",
    });
    expect(again).toBe(message);
  });
});

describe("verifyWalletSignature", () => {
  it("accepts a valid signature", () => {
    expect(verifyWalletSignature(message, sign(message), wallet)).toBe(true);
  });

  it("rejects a signature over a different message", () => {
    expect(verifyWalletSignature(message, sign(message + "x"), wallet)).toBe(false);
  });

  it("rejects a signature from a different wallet", () => {
    const other = nacl.sign.keyPair();
    expect(verifyWalletSignature(message, sign(message, other.secretKey), wallet)).toBe(false);
  });

  it("rejects malformed input without throwing", () => {
    expect(verifyWalletSignature(message, "not-base58!!", wallet)).toBe(false);
    expect(verifyWalletSignature(message, sign(message), "short")).toBe(false);
  });
});

describe("isValidWalletAddress", () => {
  it("validates 32-byte base58 keys", () => {
    expect(isValidWalletAddress(wallet)).toBe(true);
    expect(isValidWalletAddress("11111111111111111111111111111111")).toBe(true);
    expect(isValidWalletAddress("hello")).toBe(false);
    expect(isValidWalletAddress("0OIl")).toBe(false);
  });
});

describe("session tokens", () => {
  const secret = new TextEncoder().encode("a".repeat(32));

  it("round-trips a session", async () => {
    const token = await createSessionToken({ wallet, userId: "user-1" }, secret);
    expect(await readSessionToken(token, secret)).toEqual({ wallet, userId: "user-1" });
  });

  it("rejects a token signed with another secret", async () => {
    const token = await createSessionToken({ wallet, userId: "user-1" }, secret);
    const other = new TextEncoder().encode("b".repeat(32));
    expect(await readSessionToken(token, other)).toBeNull();
  });

  it("rejects missing or garbage tokens", async () => {
    expect(await readSessionToken(undefined, secret)).toBeNull();
    expect(await readSessionToken("garbage", secret)).toBeNull();
  });
});

describe("verifyRequestSchema", () => {
  it("accepts a well-formed body", () => {
    expect(() => verifyRequestSchema.parse({ wallet, nonce, signature: sign(message) })).not.toThrow();
  });

  it("rejects a bad nonce", () => {
    expect(() => verifyRequestSchema.parse({ wallet, nonce: "xyz", signature: sign(message) })).toThrow();
  });
});
