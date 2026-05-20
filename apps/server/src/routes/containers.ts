import prisma from "@shiftline/db";
import { Hono } from "hono";
import { z } from "zod";
import { getImageDigest, pullImage, recreateContainer } from "../lib/docker";
import { checkForUpdate } from "../lib/registry";
import { emitSocket } from "../lib/socket";
import { authMiddleware } from "../middleware/auth";

const containers = new Hono();
containers.use(authMiddleware);

const createSchema = z.object({
	name: z.string().min(1),
	dockerName: z.string().min(1),
	image: z.string().min(1),
	tag: z.string().default("latest"),
	autoUpdate: z.boolean().default(false),
});

const patchSchema = z.object({
	name: z.string().min(1).optional(),
	tag: z.string().optional(),
	autoUpdate: z.boolean().optional(),
});

containers.get("/", async (c) => {
	const all = await prisma.container.findMany({
		orderBy: { createdAt: "desc" },
		include: { _count: { select: { logs: true } } },
	});
	return c.json(all);
});

containers.post("/", async (c) => {
	const body = await c.req.json().catch(() => null);
	const result = createSchema.safeParse(body);
	if (!result.success) return c.json({ error: "Invalid input", issues: result.error.issues }, 400);

	const { name, dockerName, image, tag, autoUpdate } = result.data;
	const currentDigest = await getImageDigest(dockerName).catch(() => null);

	const container = await prisma.container.create({
		data: { name, dockerName, image, tag, autoUpdate, currentDigest },
	});

	await prisma.containerLog.create({
		data: { containerId: container.id, type: "CHECK", message: "Container added for monitoring" },
	});

	emitSocket("containers:refreshed", {});
	return c.json(container, 201);
});

containers.get("/:id", async (c) => {
	const id = c.req.param("id");
	const container = await prisma.container.findUnique({
		where: { id },
		include: { logs: { orderBy: { createdAt: "desc" }, take: 100 } },
	});
	if (!container) return c.json({ error: "Not found" }, 404);
	return c.json(container);
});

containers.patch("/:id", async (c) => {
	const id = c.req.param("id");
	const body = await c.req.json().catch(() => null);
	const result = patchSchema.safeParse(body);
	if (!result.success) return c.json({ error: "Invalid input" }, 400);

	const container = await prisma.container
		.update({ where: { id }, data: result.data })
		.catch(() => null);
	if (!container) return c.json({ error: "Not found" }, 404);
	return c.json(container);
});

containers.delete("/:id", async (c) => {
	const id = c.req.param("id");
	await prisma.container.delete({ where: { id } }).catch(() => {});
	emitSocket("containers:refreshed", {});
	return c.json({ success: true });
});

containers.post("/:id/check", async (c) => {
	const id = c.req.param("id");
	const container = await prisma.container.findUnique({ where: { id } });
	if (!container) return c.json({ error: "Not found" }, 404);

	emitSocket("container:checking", { id });

	const registryConfigs = await prisma.registryConfig.findMany();
	const result = await checkForUpdate(container.image, container.tag, container.currentDigest, registryConfigs);

	const logType = result.error ? "ERROR" : result.hasUpdate ? "UPDATE_AVAILABLE" : "CHECK";
	const message = result.error
		? `Check failed: ${result.error}`
		: result.hasUpdate
			? `Update available (${container.currentDigest?.slice(7, 19)} → ${result.latestDigest?.slice(7, 19)})`
			: "Up to date";

	await prisma.containerLog.create({ data: { containerId: id, type: logType, message } });

	const updated = await prisma.container.update({
		where: { id },
		data: {
			hasUpdate: result.hasUpdate,
			latestDigest: result.latestDigest ?? container.latestDigest,
			lastCheckedAt: new Date(),
		},
	});

	emitSocket("container:status", updated);
	return c.json(updated);
});

containers.post("/:id/update", async (c) => {
	const id = c.req.param("id");
	const container = await prisma.container.findUnique({ where: { id } });
	if (!container) return c.json({ error: "Not found" }, 404);

	emitSocket("container:updating", { id, message: "Pulling new image…" });

	await prisma.containerLog.create({
		data: { containerId: id, type: "UPDATE_STARTED", message: `Pulling ${container.image}:${container.tag}` },
	});

	try {
		await pullImage(container.image, container.tag, (event) => {
			emitSocket("container:updating", { id, message: event.status });
		});

		emitSocket("container:updating", { id, message: "Recreating container…" });
		await recreateContainer(container.dockerName);

		const newDigest = await getImageDigest(container.dockerName).catch(() => null);

		const updated = await prisma.container.update({
			where: { id },
			data: {
				hasUpdate: false,
				currentDigest: newDigest ?? container.latestDigest,
				latestDigest: null,
			},
		});

		await prisma.containerLog.create({
			data: { containerId: id, type: "UPDATE_SUCCESS", message: "Container updated and restarted" },
		});

		emitSocket("container:status", updated);
		return c.json(updated);
	} catch (err) {
		const message = err instanceof Error ? err.message : "Update failed";
		await prisma.containerLog.create({ data: { containerId: id, type: "UPDATE_FAILED", message } });
		emitSocket("container:status", { id, error: message });
		return c.json({ error: message }, 500);
	}
});

export default containers;
