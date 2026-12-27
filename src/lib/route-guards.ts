import { redirect } from "@tanstack/react-router";
import { getCurrentUser } from "#/server/auth";

export async function requireAuthenticatedUser() {
  const user = await getCurrentUser();
  if (!user) {
    throw redirect({ to: "/login" });
  }
  return user;
}

export async function requireSuperAdmin() {
  const user = await requireAuthenticatedUser();
  if (user.role !== "SUPER_ADMIN") {
    if (user.businessId) {
      throw redirect({
        to: "/businesses/$businessId",
        params: { businessId: user.businessId },
      });
    }
    throw redirect({ to: "/login" });
  }
  return user;
}

export async function requireBusinessAccess(businessId: string) {
  const user = await requireAuthenticatedUser();
  if (user.role !== "SUPER_ADMIN" && user.businessId !== businessId) {
    if (user.businessId) {
      throw redirect({
        to: "/businesses/$businessId",
        params: { businessId: user.businessId },
      });
    }
    throw redirect({ to: "/login" });
  }
  return user;
}
