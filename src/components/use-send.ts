"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** Sends JSON to a route, keeps the error to show next to the button, and refreshes the page data on success. */
export function useSend(url: string) {
  const router = useRouter();
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send<T = unknown>(body: object): Promise<T | null> {
    setIsSending(true);
    setError(null);
    try {
      const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const answer = await response.json();
      if (!response.ok) throw new Error(answer.error);
      router.refresh();
      return answer as T;
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "No connection. Please try again.");
      return null;
    } finally {
      setIsSending(false);
    }
  }
  return { send, isSending, error };
}
