import prisma from "@shiftline/db";
import { Hono } from "hono";
import { z } from "zod";
import { authMiddleware } from "../middleware/auth";

export type RegistryConfig = {
	id: string;
	registry: string;
	username: string | null;
	password: string | null;
};

const registries = new Hono();
registries.use(authMiddleware);

const registrySchema = z.object({
	registry: z.string().min(1),
	username: z.string().optional(),
	password: z.string().optional(),
});

registries.get("/", async (c) => {
	const configs = await prisma.registryConfig.findMany({
		orderBy: { registry: "asc" },
		select: { id: true, registry: true, username: true, createdAt: true },
	});
	return c.json(configs);
});

registries.post("/", async (c) => {
	const body = await c.req.json().catch(() => null);
	const result = registrySchema.safeParse(body);
	if (!result.success) return c.json({ error: "Invalid input" }, 400);

	const { registry, username, password } = result.data;
	const config = await prisma.registryConfig.upsert({
		where: { registry },
		update: { username: username ?? null, password: password ?? null },
		create: { registry, username: username ?? null, password: password ?? null },
	});
	return c.json(config, 201);
});

registries.delete("/:id", async (c) => {
	const id = c.req.param("id");
	await prisma.registryConfig.delete({ where: { id } }).catch(() => {});
	return c.json({ success: true });
});

export default registries;
