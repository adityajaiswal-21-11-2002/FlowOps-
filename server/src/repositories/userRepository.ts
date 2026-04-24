import { prismaClient } from "../db/prismaClient";

export async function findUserByEmail(email: string) {
  return prismaClient.users.findUnique({ where: { email } });
}

export async function findUserById(id: string) {
  return prismaClient.users.findUnique({ where: { id } });
}
