import prisma from "@shiftline/db";
import { checkForUpdate } from "../lib/registry";
import { emitSocket } from "../lib/socket";
import { inngest } from "./client.js";

type AppFunction = ReturnType<typeof inngest.createFunction>;

export const checkAllContainers: AppFunction = inngest.createFunction(
	{
		id: "check-all-containers",
		triggers: [{ cron: "0 * * * *" }],
	},
	async ({ step }) => {
		const containers = await step.run("fetch-containers", () =>
			prisma.container.findMany({ where: { hasUpdate: false } }),
		);

		const registryConfigs = await step.run("fetch-registry-configs", () => prisma.registryConfig.findMany());

		let updatesFound = 0;

		for (const container of containers) {
			await step.run(`check-${container.id}`, async () => {
				emitSocket("container:checking", { id: container.id });

				const result = await checkForUpdate(
					container.image,
					container.tag,
					container.currentDigest,
					registryConfigs,
				);

				const logType = result.error ? "ERROR" : result.hasUpdate ? "UPDATE_AVAILABLE" : "CHECK";
				const message = result.error
					? `Check failed: ${result.error}`
					: result.hasUpdate
						? `Update available (${container.currentDigest?.slice(7, 19)} → ${result.latestDigest?.slice(7, 19)})`
						: "Up to date";

				await prisma.containerLog.create({ data: { containerId: container.id, type: logType, message } });

				const updated = await prisma.container.update({
					where: { id: container.id },
					data: {
						hasUpdate: result.hasUpdate,
						latestDigest: result.latestDigest ?? container.latestDigest,
						lastCheckedAt: new Date(),
					},
				});

				emitSocket("container:status", updated);

				if (result.hasUpdate) updatesFound++;

				if (result.hasUpdate && container.autoUpdate) {
					await inngest.send({
						name: "container/update.requested",
						data: { containerId: container.id },
					});
				}
			});
		}

		emitSocket("containers:refreshed", {});
		return { checked: containers.length, updatesFound };
	},
);

export const checkSingleContainer: AppFunction = inngest.createFunction(
	{
		id: "check-single-container",
		retries: 2,
		triggers: [{ event: "container/check.requested" }],
	},
	async ({ event, step }) => {
		const { containerId } = event.data as { containerId: string };

		const container = await step.run("fetch-container", () =>
			prisma.container.findUnique({ where: { id: containerId } }),
		);

		if (!container) throw new Error(`Container ${containerId} not found`);

		const registryConfigs = await step.run("fetch-registry-configs", () => prisma.registryConfig.findMany());

		const result = await step.run("check-registry", () =>
			checkForUpdate(container.image, container.tag, container.currentDigest, registryConfigs),
		);

		await step.run("update-db", async () => {
			const logType = result.error ? "ERROR" : result.hasUpdate ? "UPDATE_AVAILABLE" : "CHECK";
			const message = result.error
				? `Check failed: ${result.error}`
				: result.hasUpdate
					? `Update available`
					: "Up to date";

			await prisma.containerLog.create({ data: { containerId, type: logType, message } });

			const updated = await prisma.container.update({
				where: { id: containerId },
				data: {
					hasUpdate: result.hasUpdate,
					latestDigest: result.latestDigest ?? container.latestDigest,
					lastCheckedAt: new Date(),
				},
			});

			emitSocket("container:status", updated);
		});

		return result;
	},
);

export const cleanupExpiredSessions: AppFunction = inngest.createFunction(
	{
		id: "cleanup-expired-sessions",
		triggers: [{ cron: "0 2 * * *" }],
	},
	async ({ step }) => {
		const deleted = await step.run("delete-expired", () =>
			prisma.session.deleteMany({ where: { expiresAt: { lt: new Date() } } }),
		);
		return { deleted: deleted.count };
	},
);

export const functions: AppFunction[] = [checkAllContainers, checkSingleContainer, cleanupExpiredSessions];
