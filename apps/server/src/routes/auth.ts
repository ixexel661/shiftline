import prisma from "@shiftline/db";
import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { z } from "zod";
import { createSession, deleteSession, hashPassword, verifyPassword } from "../lib/auth";
import { authMiddleware } from "../middleware/auth";

const auth = new Hono();

const COOKIE_OPTIONS = {
	httpOnly: true,
	secure: process.env["NODE_ENV"] === "production",
	sameSite: "Lax" as const,
	maxAge: 60 * 60 * 24 * 30,
	path: "/",
};

auth.get("/check-setup", async (c) => {
	const count = await prisma.user.count();
	return c.json({ needsSetup: count === 0 });
});

const setupSchema = z.object({
	name: z.string().min(1),
	email: z.string().email(),
	password: z.string().min(8),
});

auth.post("/setup", async (c) => {
	const count = await prisma.user.count();
	if (count > 0) {
		return c.json({ error: "Setup already completed" }, 403);
	}

	const body = await c.req.json().catch(() => null);
	const result = setupSchema.safeParse(body);
	if (!result.success) {
		return c.json({ error: "Invalid input", issues: result.error.issues }, 400);
	}

	const { name, email, password } = result.data;
	const passwordHash = await hashPassword(password);

	const user = await prisma.user.create({
		data: { name, email, passwordHash, role: "ADMIN" },
		select: { id: true, name: true, email: true, role: true },
	});

	const session = await createSession(user.id);
	setCookie(c, "session", session.token, COOKIE_OPTIONS);

	return c.json({ user });
});

const loginSchema = z.object({
	email: z.string().email(),
	password: z.string().min(1),
});

auth.post("/login", async (c) => {
	const body = await c.req.json().catch(() => null);
	const result = loginSchema.safeParse(body);
	if (!result.success) {
		return c.json({ error: "Invalid input" }, 400);
	}

	const { email, password } = result.data;
	const user = await prisma.user.findUnique({ where: { email } });

	if (!user || !(await verifyPassword(password, user.passwordHash))) {
		return c.json({ error: "Invalid credentials" }, 401);
	}

	const session = await createSession(user.id);
	setCookie(c, "session", session.token, COOKIE_OPTIONS);

	return c.json({
		user: { id: user.id, name: user.name, email: user.email, role: user.role },
	});
});

auth.post("/logout", authMiddleware, async (c) => {
	const token = getCookie(c, "session");
	if (token) await deleteSession(token);
	deleteCookie(c, "session", { path: "/" });
	return c.json({ success: true });
});

auth.get("/me", authMiddleware, (c) => {
	return c.json({ user: c.get("user") });
});

export default auth;
