import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return await updateSession(request);
}

// Run auth session checks only on authenticated routes so public pages stay instant.
export const config = {
  matcher: [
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
