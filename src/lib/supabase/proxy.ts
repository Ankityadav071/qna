import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  applyRememberCookieOptions,
  isRememberEnabledFromCookieList,
} from "@/lib/supabase/auth-cookie";

const PROTECTED_PREFIXES = [
  "/setup",
  "/my-link",
  "/inbox",
  "/games",
  "/tiers",
  "/settings",
  "/reports",
];

const AUTH_ENTRY_PATHS = new Set(["/", "/signup"]);

function isProtectedPath(path: string): boolean {
  return PROTECTED_PREFIXES.some((prefix) => path.startsWith(prefix));
}

function hasSupabaseAuthCookie(request: NextRequest): boolean {
  return request.cookies.getAll().some((cookie) => cookie.name.startsWith("sb-"));
}

function withCopiedCookiesAndHeaders(
  target: NextResponse,
  baseResponse?: NextResponse
): NextResponse {
  if (baseResponse) {
    for (const cookie of baseResponse.cookies.getAll()) {
      target.cookies.set(cookie);
    }
    for (const header of ["cache-control", "expires", "pragma"]) {
      const value = baseResponse.headers.get(header);
      if (value) target.headers.set(header, value);
    }
  }
  return target;
}

function redirectToLogin(request: NextRequest, baseResponse?: NextResponse) {
  const loginUrl = request.nextUrl.clone();
  loginUrl.pathname = "/signup";
  loginUrl.search = "?mode=login";
  return withCopiedCookiesAndHeaders(
    NextResponse.redirect(loginUrl),
    baseResponse
  );
}

function redirectToApp(request: NextRequest, baseResponse?: NextResponse) {
  const appUrl = request.nextUrl.clone();
  appUrl.pathname = "/my-link";
  appUrl.search = "";
  return withCopiedCookiesAndHeaders(
    NextResponse.redirect(appUrl),
    baseResponse
  );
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

  const remember = isRememberEnabledFromCookieList(request.cookies.getAll());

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
          supabaseResponse.cookies.set(
            name,
            value,
            applyRememberCookieOptions(options, remember)
          )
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

  // Keep signed-in users logged in seamlessly: never re-show landing or login forms.
  if (
    isAuthenticated &&
    AUTH_ENTRY_PATHS.has(path) &&
    !request.nextUrl.searchParams.has("force") &&
    !request.nextUrl.searchParams.has("error")
  ) {
    return redirectToApp(request, supabaseResponse);
  }

  return supabaseResponse;
}
