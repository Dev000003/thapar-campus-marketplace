"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";
import { empty } from "@/lib/types";
import { demoExitKey, snapshot, photoUrls, supabase } from "@/lib/market";
import type { Snapshot } from "@/lib/types";
export const explain = (e: unknown) =>
  e instanceof Error ? e.message : "The operation could not be completed.";
function useStoreValue() {
  const [data, setData] = useState<Snapshot>(empty),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  const [photos, setPhotos] = useState<Record<string, string>>({}),
    [saved, setSaved] = useState<string[]>([]);
  const generation = useRef(0);
  const refresh = useCallback(async () => {
    const current = ++generation.current;
    try {
      const fresh = await snapshot();
      if (current !== generation.current) return;
      setData(fresh);
      setError("");
      const paths = fresh.listings.flatMap((l) =>
        l.cover_path ? [l.cover_path] : [],
      );
      const urls = await photoUrls(paths);
      if (current === generation.current) setPhotos(urls);
    } catch (e) {
      if (current === generation.current) {
        setData(empty);
        setPhotos({});
        setError(explain(e));
      }
    } finally {
      if (current === generation.current) setLoading(false);
    }
  }, []);
  useEffect(() => {
    void refresh();
    const { data: sub } =
      supabase?.auth.onAuthStateChange((event) => {
        if (event !== "INITIAL_SESSION") setTimeout(() => void refresh(), 0);
      }) || {};
    function onStorage(event: StorageEvent) {
      if (event.key === demoExitKey) void refresh();
    }
    window.addEventListener("storage", onStorage);
    const timer = setInterval(() => {
      if (!document.hidden) void refresh();
    }, 300000);
    return () => {
      sub?.subscription.unsubscribe();
      window.removeEventListener("storage", onStorage);
      clearInterval(timer);
    };
  }, [refresh]);
  const userKey = "tiet:saved:" + (data.account?.id || "guest");
  useEffect(() => {
    try {
      setSaved(JSON.parse(localStorage.getItem(userKey) || "[]"));
    } catch {
      setSaved([]);
    }
  }, [userKey]);
  function toggleSaved(id: string) {
    setSaved((previous) => {
      const next = previous.includes(id)
        ? previous.filter((x) => x !== id)
        : [...previous, id];
      localStorage.setItem(userKey, JSON.stringify(next));
      return next;
    });
  }
  return { data, photos, saved, toggleSaved, loading, error, refresh };
}
const Store = createContext<ReturnType<typeof useStoreValue> | null>(null);
export function Provider({ children }: { children: ReactNode }) {
  return <Store.Provider value={useStoreValue()}>{children}</Store.Provider>;
}
export function useMarket() {
  const value = useContext(Store);
  if (!value) throw Error("Missing marketplace provider");
  return value;
}
