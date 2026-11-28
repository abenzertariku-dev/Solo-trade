import nacl from "tweetnacl";
import bs58 from "bs58";

/** Returns true if `wallet` is a base58 string that decodes to a 32-byte ed25519 public key. */
export function isValidWalletAddress(wallet: string): boolean {
  try {
    return bs58.decode(wallet).length === 32;
  } catch {
    return false;
  }
}

/** Verifies an ed25519 signature (base58) of `message` by `wallet` (base58 public key). */
export function verifyWalletSignature(message: string, signatureB58: string, wallet: string): boolean {
  try {
    const signature = bs58.decode(signatureB58);
    const publicKey = bs58.decode(wallet);
    if (signature.length !== 64 || publicKey.length !== 32) return false;
    return nacl.sign.detached.verify(new TextEncoder().encode(message), signature, publicKey);
  } catch {
    return false;
  }
}
