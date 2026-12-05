import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { publicConfig } from "./config";

export async function sessionClient() {
  const { url, key } = publicConfig();
  if (!url || !key) return null;
  const jar = await cookies();
  return createServerClient(url, key, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll(items) {
        try {
          for (const { name, value, options } of items)
            jar.set(name, value, options);
        } catch {
          /* Read-only server render; auth mutations run in route handlers. */
        }
      },
    },
  });
}
