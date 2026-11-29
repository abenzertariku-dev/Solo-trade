"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api/client";
import type { TokenQuote } from "@/lib/market/types";

export function useQuotes(refreshMs = 60_000) {
  const [quotes, setQuotes] = useState<TokenQuote[] | null>(null);
  const [source, setSource] = useState<string>("");
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await apiFetch<{ quotes: TokenQuote[]; source: string; updatedAt: number }>("/api/market/prices");
      setQuotes(r.quotes);
      setSource(r.source);
      setUpdatedAt(r.updatedAt);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    void load();
    const id = setInterval(() => void load(), refreshMs);
    return () => clearInterval(id);
  }, [load, refreshMs]);

  return { quotes, source, updatedAt, error, reload: load };
}
