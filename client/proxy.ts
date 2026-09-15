import { NextRequest, NextResponse } from "next/server";
import {
    authRoutes,
    isProtectedRoute,
    isUnauthenticatedRoute,
} from "@/features/auth";

async function fetchSession(request: NextRequest) {
    const response = await fetch(
        new URL("/api/auth/get-session", request.nextUrl.origin),
        {
            headers: {
                cookie: request.headers.get("cookie") ?? "",
            },
            cache: "no-store",
        },
    );

    if (!response.ok) {
        return null;
    }

    const data = await response.json();
    return data?.user ? data : null;
}

/**
 * That request never leaves the Next.js server as a "browser-visible" call — but more importantly, since this is a server-to-server fetch made from inside middleware, it goes through Next's own routing layer, which applies next.config.ts's rewrites():

ts
{
    source: "/api/auth/:path*",
    destination: `${apiUrl}/api/auth/:path*`,   // http://localhost:8080/api/auth/:path*
}

So the actual path is: middleware fetches :3000/api/auth/get-session → Next's rewrite engine intercepts that and forwards it to :8080/api/auth/get-session → response comes back → middleware gets the real session data. The backend URL is reached, just indirectly, through the rewrite you already found.
 */

const KNOWN_ROUTE_PATTERNS: RegExp[] = [
    /^\/$/,
    /^\/login$/,
    /^\/dashboard$/,
    // /^\/settings\/memory$/,
    // /^\/workspace\/[^/]+$/,
    // /^\/workspace\/[^/]+\/learn$/,
    // /^\/workspace\/[^/]+\/settings$/,
    // /^\/workspace\/[^/]+\/sources$/,
];

function isKnownRoute(pathname: string) {
    return KNOWN_ROUTE_PATTERNS.some((pattern) => pattern.test(pathname));
}

export async function proxy(request: NextRequest) {
    const { pathname } = request.nextUrl;

     if (!isKnownRoute(pathname)) {
        return NextResponse.redirect(new URL(authRoutes.dashboard, request.url));
    }

    const session = await fetchSession(request);

    if (isProtectedRoute(pathname) && !session) {
        const loginUrl = new URL(authRoutes.login, request.url);
        loginUrl.searchParams.set("callbackUrl", pathname);
        return NextResponse.redirect(loginUrl);
    }
           /**
         * If there's no callbackUrl param (e.g. someone navigated to /login directly, not via a redirect), it falls back to authRoutes.dashboard — a sensible default.

One subtlety worth noting: only the pathname is preserved, not the full URL — so in my example above, ?tab=pdf would be lost across the login round-trip unless someone deliberately extended this to also forward request.nextUrl.search. Minor, but worth knowing if a protected page ever relies on query params for its initial state.
         */

    if (isUnauthenticatedRoute(pathname) && session) {
        return NextResponse.redirect(new URL(authRoutes.dashboard, request.url));
    }

    return NextResponse.next();
}

/**
 * So if someone hits http://localhost:3000/workspace/123/sources?tab=pdf:

request.url → the full string "http://localhost:3000/workspace/123/sources?tab=pdf"
request.nextUrl.pathname → just "/workspace/123/sources"
 */

export const config = { // this matches all routes like /sadvb/dsfcbds
     matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"], // Yes — /dashboard/:path* matches /dashboard by itself too.
};// also if no config is exported from this file , then nextjs middleware will run on every request
// also exporting config is necessary to make nextjs function properly
//wh requireAuth in each file uner (protected) when already proxy.ts is validating

/**
 * 
Two reasons requireAuth() still matters even with proxy.ts in place:

Middleware can't hand data to the page. It only knows session yes/no and can redirect — it can't pass the actual Session object into the component. requireAuth() is what actually fetches session.user.name etc. for the page to render.
It's a fail-safe if middleware config drifts. The matcher array in proxy.ts has to be updated manually for every new protected route. Forget to add a route there, and middleware silently skips it — no error, just an unprotected page. requireAuth() inside the page is a second, independent check that still catches it.
So it's not redundant: middleware = fast pre-render redirect + route gating; requireAuth() = actual session data + a backup check that doesn't share the same failure mode.
 */