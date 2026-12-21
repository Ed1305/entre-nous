"use client";
import { useEffect, useState, type DependencyList } from "react";
import { useApp } from "@/components/providers/app-provider";

export interface DataState<T> {
  data: T | undefined;
  loading: boolean;
  error: string | null;
}

/** Loads data from the repository and reloads whenever couple data changes. */
export function useData<T>(load: () => Promise<T>, deps: DependencyList = []): DataState<T> {
  const { version } = useApp();
  const [state, setState] = useState<DataState<T>>({ data: undefined, loading: true, error: null });

  useEffect(() => {
    let alive = true;
    load()
      .then((data) => alive && setState({ data, loading: false, error: null }))
      .catch((e: unknown) =>
        alive && setState((s) => ({ ...s, loading: false, error: e instanceof Error ? e.message : "Une erreur est survenue." })),
      );
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, ...deps]);

  return state;
}
