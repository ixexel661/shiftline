import { getCookie } from "hono/cookie";
import { createMiddleware } from "hono/factory";
import { getSessionUser } from "../lib/auth";

export type AuthUser = {
	id: string;
	name: string;
	email: string;
	role: string;
};

type AuthEnv = { Variables: { user: AuthUser | null } };

export const authMiddleware = createMiddleware<AuthEnv>(async (c, next) => {
	const token = getCookie(c, "session");
	c.set("user", token ? await getSessionUser(token) : null);
	return next();
});
