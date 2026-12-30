import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import {
  applyRememberCookieOptions,
  isRememberEnabledFromCookieList,
} from "@/lib/supabase/auth-cookie";

export async function createClient() {
  const cookieStore = await cookies();
  const remember = isRememberEnabledFromCookieList(cookieStore.getAll());

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(
                name,
                value,
                applyRememberCookieOptions(options, remember)
              )
            );
          } catch {
            // Called from a Server Component; src/proxy.ts handles token refresh and cookie writes.
          }
        },
      },
    }
  );
}
