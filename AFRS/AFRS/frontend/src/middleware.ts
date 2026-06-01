// src/middleware.ts
import { authMiddleware } from "@clerk/nextjs";
// This default export applies Clerk's authentication logic.
// By default, it protects all routes that are not part of Clerk's
// authentication flow or explicitly marked as public.
export default authMiddleware();


export const config = {
  matcher: ["/((?!_next|.*\\..*).*)"],
};