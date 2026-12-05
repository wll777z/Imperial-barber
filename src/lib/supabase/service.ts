import "server-only";
import { createClient } from "@supabase/supabase-js";
import { publicConfig, serverKey } from "./config";

export function getServerConfig() {
  const { url, key: anonKey } = publicConfig();
  const serviceRoleKey = serverKey();
  if (!url || !anonKey || !serviceRoleKey) throw Error("UNAVAILABLE");
  return { url, anonKey, serviceRoleKey };
}
export function serviceClient() {
  const { url, serviceRoleKey } = getServerConfig();
  return createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
