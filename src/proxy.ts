import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return await updateSession(request);
}

// Run auth session checks on authenticated routes plus / and /signup
// so returning signed-in users skip the landing/login screen automatically.
export const config = {
  matcher: [
    "/",
    "/signup",
    "/setup/:path*",
    "/my-link/:path*",
    "/inbox/:path*",
    "/games/:path*",
    "/tiers/:path*",
    "/settings/:path*",
    "/reports/:path*",
    "/reset-password/:path*",
  ],
};
