import { afterEach, beforeEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { publicConfig, serverKey } from "@/lib/supabase/config";

beforeEach(() => {
  for (const key of [
    "NEXT_PUBLIC_SUPABASE_URL",
    "SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    "SUPABASE_ANON_KEY",
    "SUPABASE_SECRET_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
  ])
    vi.stubEnv(key, undefined);
});
afterEach(() => vi.unstubAllEnvs());

it("uses the current Supabase public and server keys", () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://project.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
  vi.stubEnv("SUPABASE_SECRET_KEY", "sb_secret_test");
  expect(publicConfig()).toEqual({
    url: "https://project.supabase.co",
    key: "sb_publishable_test",
  });
  expect(serverKey()).toBe("sb_secret_test");
});

it("accepts the legacy Supabase variables", () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://project.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "legacy-anon");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "legacy-service");
  expect(publicConfig()).toEqual({
    url: "https://project.supabase.co",
    key: "legacy-anon",
  });
  expect(serverKey()).toBe("legacy-service");
});

it("never substitutes a publishable key for the server key", () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
  expect(serverKey()).toBeUndefined();
});
