"use client";
import type { Repository } from "./repository";
import { DemoRepository } from "./demo-adapter";
import { SupabaseRepository } from "./supabase-adapter";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** Supabase when configured, otherwise the clearly labelled local demo. */
export const isSupabaseConfigured = Boolean(url && key);

let repo: Repository | null = null;
export function getRepository(): Repository {
  if (!repo) repo = isSupabaseConfigured ? new SupabaseRepository(url!, key!) : new DemoRepository();
  return repo;
}

export type { Repository };
export * from "./types";
