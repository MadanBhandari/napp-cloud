import { createServerFn } from "@tanstack/react-start";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "#/db";
import { users } from "#/db/schema";
import {
  clearSessionCookie,
  createSessionCookie,
  getSessionUser,
  hashPassword,
  verifyPassword,
} from "#/lib/auth";

const LoginSchema = z.object({
  email: z.email(),
  password: z.string().min(1),
});

const ResetPasswordSchema = z.object({
  userId: z.uuid(),
  newPassword: z.string().min(6, "Password must be at least 6 characters"),
});

export const getCurrentUser = createServerFn({ method: "GET" }).handler(
  async () => {
    return getSessionUser();
  },
);

export const loginUser = createServerFn({ method: "POST" })
  .validator(LoginSchema)
  .handler(async ({ data }) => {
    const email = data.email.trim().toLowerCase();

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (!user || !user.isActive) {
      throw new Error("Invalid email or password.");
    }

    if (!verifyPassword(data.password, user.passwordHash)) {
      throw new Error("Invalid email or password.");
    }

    return createSessionCookie({
      id: user.id,
      businessId: user.businessId,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
    });
  });

export const logoutUser = createServerFn({ method: "POST" }).handler(
  async () => {
    clearSessionCookie();
    return { ok: true };
  },
);

export const resetUserPassword = createServerFn({ method: "POST" })
  .validator(ResetPasswordSchema)
  .handler(async ({ data }) => {
    const session = getSessionUser();
    if (!session || session.role !== "SUPER_ADMIN") {
      throw new Error("Forbidden: Only SUPER_ADMIN can reset user passwords.");
    }

    const [updated] = await db
      .update(users)
      .set({
        passwordHash: hashPassword(data.newPassword),
        updatedAt: new Date(),
      })
      .where(eq(users.id, data.userId))
      .returning({
        id: users.id,
        email: users.email,
        fullName: users.fullName,
      });

    if (!updated) {
      throw new Error("User not found.");
    }

    return updated;
  });
