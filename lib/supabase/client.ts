import { createClient } from "@supabase/supabase-js";

function createBrowserClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (typeof window === "undefined" || !url || !anonKey) return null;
  return createClient(url, anonKey);
}

let client: ReturnType<typeof createBrowserClient> | undefined;

// Realtime is optional. The homepage independently polls its bootstrap route.
export function getBrowserSupabase() {
  return (client ??= createBrowserClient());
}
