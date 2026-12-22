import { createServerFn } from "@tanstack/react-start";
import { and, desc, eq } from "drizzle-orm";
import crypto from "node:crypto";
import { z } from "zod";
import { db } from "../db";
import { users } from "../db/schema";

const CreateUserSchema = z.object({
  businessId: z.string().uuid(),
  fullName: z.string().min(2),
  email: z.string().email(),
  phone: z.string().optional(),
  role: z.enum(["OWNER", "STAFF", "CASHIER"]).default("STAFF"),
  password: z.string().min(6),
  pin: z
    .string()
    .regex(/^\d{4,6}$/, "PIN must be 4-6 digits")
    .optional(),
});

const UpdateUserSchema = z.object({
  id: z.string().uuid(),
  businessId: z.string().uuid(),
  fullName: z.string().min(2).optional(),
  phone: z.string().optional(),
  role: z.enum(["OWNER", "STAFF", "CASHIER"]).optional(),
  pin: z
    .string()
    .regex(/^\d{4,6}$/)
    .optional(),
  isActive: z.boolean().optional(),
});

// Replace with argon2/bcrypt in production
function hashSecret(secret: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(secret, salt, 32).toString("hex");
  return `${salt}:${derived}`;
}

export const listBusinessUsers = createServerFn({ method: "GET" })
  .validator(z.object({ businessId: z.string().uuid() }))
  .handler(async ({ data }) => {
    return db
      .select({
        id: users.id,
        businessId: users.businessId,
        syncUid: users.syncUid,
        fullName: users.fullName,
        email: users.email,
        phone: users.phone,
        role: users.role,
        isActive: users.isActive,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.businessId, data.businessId))
      .orderBy(desc(users.createdAt));
  });

export const addBusinessUser = createServerFn({ method: "POST" })
  .validator(CreateUserSchema)
  .handler(async ({ data }) => {
    const syncUid = `usr-${crypto.randomUUID()}`;
    const [created] = await db
      .insert(users)
      .values({
        businessId: data.businessId,
        syncUid,
        fullName: data.fullName.trim(),
        email: data.email.trim().toLowerCase(),
        phone: data.phone?.trim() || null,
        role: data.role,
        passwordHash: hashSecret(data.password),
        pinHash: data.pin ? hashSecret(data.pin) : null,
        isActive: true,
      })
      .returning({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        role: users.role,
        isActive: users.isActive,
      });

    return created;
  });

export const updateBusinessUser = createServerFn({ method: "POST" })
  .validator(UpdateUserSchema)
  .handler(async ({ data }) => {
    const { id, businessId, pin, ...rest } = data;
    const [updated] = await db
      .update(users)
      .set({
        ...rest,
        ...(pin ? { pinHash: hashSecret(pin) } : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(users.id, id), eq(users.businessId, businessId)))
      .returning({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        role: users.role,
        isActive: users.isActive,
      });

    if (!updated) throw new Error("User not found in this business");
    return updated;
  });
