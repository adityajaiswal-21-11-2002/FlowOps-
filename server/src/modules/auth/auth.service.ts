import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { prismaClient } from "../../db/prismaClient";
import { config } from "../../config";
import { ConflictError, UnauthorizedError } from "../../utils/errors";
import { User } from "../../types";
import { createAuditLog } from "../audit/audit.service";
import { registerSchema, loginSchema } from "./auth.schema";

export async function register(
  data: z.infer<typeof registerSchema>,
): Promise<{ user: Omit<User, "password_hash">; token: string }> {
  const existing = await prismaClient.users.findUnique({
    where: { email: data.email },
    select: { id: true },
  });
  if (existing) {
    throw new ConflictError("Email already in use");
  }

  const passwordHash = await bcrypt.hash(data.password, config.bcryptRounds);

  const user = await prismaClient.users.create({
    data: {
      email: data.email,
      password_hash: passwordHash,
      full_name: data.full_name,
    },
    select: {
      id: true,
      email: true,
      full_name: true,
      created_at: true,
      updated_at: true,
    },
  });

  if (!user) throw new Error("Failed to create user");

  await createAuditLog({
    actorId: user.id,
    action: "user.registered",
    entityType: "user",
    entityId: user.id,
  });

  const token = signToken(user.id, user.email);
  return { user, token };
}

export async function login(
  data: z.infer<typeof loginSchema>,
): Promise<{ user: Omit<User, "password_hash">; token: string }> {
  const user = await prismaClient.users.findUnique({
    where: { email: data.email },
    select: {
      id: true,
      email: true,
      full_name: true,
      password_hash: true,
      created_at: true,
      updated_at: true,
    },
  });

  if (!user) {
    throw new UnauthorizedError("Invalid email or password");
  }

  const valid = await bcrypt.compare(data.password, user.password_hash);
  if (!valid) {
    throw new UnauthorizedError("Invalid email or password");
  }

  await createAuditLog({
    actorId: user.id,
    action: "user.logged_in",
    entityType: "user",
    entityId: user.id,
  });

  const { password_hash: _pw, ...userWithoutPassword } = user;
  const token = signToken(user.id, user.email);
  return { user: userWithoutPassword, token };
}

export async function getMe(
  userId: string,
): Promise<Omit<User, "password_hash">> {
  const user = await prismaClient.users.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      full_name: true,
      created_at: true,
      updated_at: true,
    },
  });
  if (!user) throw new UnauthorizedError();
  return user;
}

function signToken(userId: string, email: string): string {
  return jwt.sign({ userId, email }, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn,
  } as jwt.SignOptions);
}
