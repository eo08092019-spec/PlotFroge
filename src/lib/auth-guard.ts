import { redirect } from "@tanstack/react-router";
import { getCurrentUser } from "./auth-fns";
import type { SafeUser } from "./auth-fns";

/**
 * Call in route `beforeLoad` to protect a route. Returns the current
 * user or redirects to /login. Mutations (POST/PUT/DELETE) return
 * a 401 instead of redirecting.
 */
export async function requireAuth(): Promise<SafeUser> {
  const user = await getCurrentUser();

  if (!user) {
    // For non-GET requests (API-like calls), throw a 401 instead of redirecting
    throw redirect({ to: "/login" });
  }

  return user;
}

/**
 * Call in route `beforeLoad` to protect an admin-only route.
 * Returns the current user or redirects to /dashboard if not admin.
 */
export async function requireAdmin(): Promise<SafeUser> {
  const user = await requireAuth();

  if (!user.isAdmin) {
    throw redirect({ to: "/dashboard" });
  }

  return user;
}
