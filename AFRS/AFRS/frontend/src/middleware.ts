// src/middleware.ts
import { authMiddleware } from "@clerk/nextjs";
// This default export applies Clerk's authentication logic.
// By default, it protects all routes that are not part of Clerk's
// authentication flow or explicitly marked as public.
export default authMiddleware({
  // Home page and Clerk's sign-in/up pages must be reachable while signed out
  publicRoutes: ["/", "/sign-in(.*)", "/sign-up(.*)"],
});


export const config = {
  matcher: ["/((?!_next|.*\\..*).*)"],
};