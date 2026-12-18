import { NextResponse, type NextRequest } from "next/server";

// First line of defence only (cookie presence). Every admin page and server action also checks the
// session AND the ADMIN role on the server (requireAdmin / assertAdmin).
export function middleware(req: NextRequest) {
  if (!req.cookies.get("pa24_session")?.value) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(req.nextUrl.pathname)}`;
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/admin/:path*", "/account/:path*"] };
