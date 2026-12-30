import { createBrowserClient } from "@supabase/ssr";
import {
  applyRememberCookieOptions,
  readRememberPreferenceClient,
  REMEMBER_MAX_AGE_SECONDS,
} from "@/lib/supabase/auth-cookie";

export function createClient(options?: { remember?: boolean }) {
  const remember = options?.remember ?? readRememberPreferenceClient();

  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookieOptions: applyRememberCookieOptions(
        {
          path: "/",
          sameSite: "lax",
          maxAge: REMEMBER_MAX_AGE_SECONDS,
        },
        remember
      ),
    }
  );
}
