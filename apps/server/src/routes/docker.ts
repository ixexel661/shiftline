import { Hono } from "hono";
import { listRunningContainers } from "../lib/docker";
import { authMiddleware } from "../middleware/auth";

const dockerRouter = new Hono();
dockerRouter.use(authMiddleware);

dockerRouter.get("/containers", async (c) => {
	try {
		const containers = await listRunningContainers();
		return c.json(containers);
	} catch (err) {
		const message = err instanceof Error ? err.message : "Failed to connect to Docker";
		return c.json({ error: message }, 503);
	}
});

export default dockerRouter;
