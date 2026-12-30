import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PROTECTED_PREFIXES = ["/setup", "/my-link", "/inbox", "/games", "/tiers", "/settings"];

function isProtectedPath(path: string): boolean {
  return PROTECTED_PREFIXES.some((prefix) => path.startsWith(prefix));
}

function hasSupabaseAuthCookie(request: NextRequest): boolean {
  return request.cookies.getAll().some((cookie) => cookie.name.startsWith("sb-"));
}

function redirectToLogin(request: NextRequest, baseResponse?: NextResponse) {
  const loginUrl = request.nextUrl.clone();
  loginUrl.pathname = "/signup";
  loginUrl.search = "?mode=login";
  const redirectResponse = NextResponse.redirect(loginUrl);
  if (baseResponse) {
    for (const cookie of baseResponse.cookies.getAll()) {
      redirectResponse.cookies.set(cookie);
    }
    for (const header of ["cache-control", "expires", "pragma"]) {
      const value = baseResponse.headers.get(header);
      if (value) redirectResponse.headers.set(header, value);
    }
  }
  return redirectResponse;
}

export async function updateSession(request: NextRequest) {
  const path = request.nextUrl.pathname;

  // Fast path: skip Supabase network call when no auth cookie is present.
  if (!hasSupabaseAuthCookie(request)) {
    if (isProtectedPath(path)) {
      return redirectToLogin(request);
    }
    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return supabaseResponse;
  }

  // Always create a fresh client per request for Fluid compute safety.
  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
        Object.entries(headers).forEach(([key, value]) =>
          supabaseResponse.headers.set(key, value)
        );
      },
    },
  });

  // Verify tokens via getClaims() on the server; never trust getSession().
  const { data } = await supabase.auth.getClaims();
  const isAuthenticated = Boolean(data?.claims?.sub);

  if (!isAuthenticated && isProtectedPath(path)) {
    return redirectToLogin(request, supabaseResponse);
  }

  return supabaseResponse;
}
