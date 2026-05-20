import { randomBytes } from "node:crypto";
import prisma from "@shiftline/db";
import bcrypt from "bcryptjs";

const SALT_ROUNDS = 12;
const SESSION_DAYS = 30;

export async function hashPassword(password: string): Promise<string> {
	return bcrypt.hash(password, SALT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
	return bcrypt.compare(password, hash);
}

export async function createSession(userId: string) {
	const token = randomBytes(32).toString("hex");
	const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
	return prisma.session.create({ data: { userId, token, expiresAt } });
}

export async function deleteSession(token: string) {
	await prisma.session.deleteMany({ where: { token } });
}

export async function getSessionUser(token: string) {
	const session = await prisma.session.findUnique({
		where: { token },
		include: {
			user: { select: { id: true, name: true, email: true, role: true } },
		},
	});

	if (!session) return null;
	if (session.expiresAt < new Date()) {
		await prisma.session.delete({ where: { id: session.id } });
		return null;
	}

	return session.user;
}
