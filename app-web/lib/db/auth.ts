import "server-only";
import { db, DbError } from "./supabase";

export interface NonceRow {
  id: string;
  wallet_pubkey: string;
  nonce: string;
  expires_at: string;
  used: boolean;
}

export async function insertNonce(wallet: string, nonce: string, expiresAt: Date): Promise<NonceRow> {
  const { data, error } = await db()
    .from("auth_nonces")
    .insert({ wallet_pubkey: wallet, nonce, expires_at: expiresAt.toISOString() })
    .select()
    .single();
  if (error) throw new DbError("insert nonce", error);
  return data as NonceRow;
}

export async function findActiveNonce(wallet: string, nonce: string): Promise<NonceRow | null> {
  const { data, error } = await db()
    .from("auth_nonces")
    .select()
    .eq("wallet_pubkey", wallet)
    .eq("nonce", nonce)
    .eq("used", false)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  if (error) throw new DbError("find nonce", error);
  return (data as NonceRow | null) ?? null;
}

/** Atomically marks a nonce used. Returns false if it was already consumed (replay). */
export async function consumeNonce(id: string): Promise<boolean> {
  const { data, error } = await db()
    .from("auth_nonces")
    .update({ used: true })
    .eq("id", id)
    .eq("used", false)
    .select("id");
  if (error) throw new DbError("consume nonce", error);
  return (data ?? []).length === 1;
}

export async function upsertUser(wallet: string): Promise<{ id: string }> {
  const { data, error } = await db()
    .from("users")
    .upsert({ wallet_pubkey: wallet }, { onConflict: "wallet_pubkey" })
    .select("id")
    .single();
  if (error) throw new DbError("upsert user", error);
  return data as { id: string };
}
