"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import bs58 from "bs58";

export interface ClientSession {
  wallet: string;
  userId: string;
}

type Status = "loading" | "signed-out" | "signed-in" | "error";

interface SessionApi {
  session: ClientSession | null;
  status: Status;
  error: string | null;
  signingIn: boolean;
  signIn: () => Promise<boolean>;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<SessionApi | null>(null);

async function readError(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { error?: string };
    return body.error ?? `Request failed (${res.status})`;
  } catch {
    return `Request failed (${res.status})`;
  }
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const { publicKey, signMessage } = useWallet();
  const [session, setSession] = useState<ClientSession | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/session", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error(await readError(res));
        return (await res.json()) as { session: ClientSession | null };
      })
      .then(({ session: s }) => {
        if (cancelled) return;
        setSession(s);
        setStatus(s ? "signed-in" : "signed-out");
      })
      .catch((e: Error) => {
        if (cancelled) return;
        setError(e.message);
        setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const signOut = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setSession(null);
    setStatus("signed-out");
  }, []);

  // If the user switches to a different wallet, the old session must not carry over.
  useEffect(() => {
    if (session && publicKey && publicKey.toBase58() !== session.wallet) void signOut();
  }, [publicKey, session, signOut]);

  const signIn = useCallback(async (): Promise<boolean> => {
    if (!publicKey || !signMessage) {
      setError("This wallet does not support message signing.");
      return false;
    }
    setSigningIn(true);
    setError(null);
    try {
      const wallet = publicKey.toBase58();
      const nonceRes = await fetch("/api/auth/nonce", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ wallet }),
      });
      if (!nonceRes.ok) throw new Error(await readError(nonceRes));
      const { nonce, message } = (await nonceRes.json()) as { nonce: string; message: string };

      const signature = await signMessage(new TextEncoder().encode(message));
      const verifyRes = await fetch("/api/auth/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ wallet, nonce, signature: bs58.encode(signature) }),
      });
      if (!verifyRes.ok) throw new Error(await readError(verifyRes));
      const s = (await verifyRes.json()) as ClientSession;
      setSession(s);
      setStatus("signed-in");
      return true;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Sign-in failed";
      setError(/reject/i.test(msg) ? "Signature request was rejected in the wallet." : msg);
      return false;
    } finally {
      setSigningIn(false);
    }
  }, [publicKey, signMessage]);

  const api = useMemo(
    () => ({ session, status, error, signingIn, signIn, signOut }),
    [session, status, error, signingIn, signIn, signOut],
  );
  return <SessionContext.Provider value={api}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionApi {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used inside <SessionProvider>");
  return ctx;
}
