import { serve as serveInngest } from "inngest/hono";
import { env } from "@shiftline/env/server";
import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { Server } from "socket.io";
import { inngest } from "./inngest/client";
import { functions } from "./inngest/functions";
import { setIo } from "./lib/socket";
import authRouter from "./routes/auth";
import containersRouter from "./routes/containers";
import dockerRouter from "./routes/docker";
import registriesRouter from "./routes/registries";

const app = new Hono();

app.use(logger());
app.use(
	"/*",
	cors({
		origin: env.CORS_ORIGIN,
		allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
		allowHeaders: ["Content-Type"],
		credentials: true,
	}),
);

app.route("/auth", authRouter);
app.route("/containers", containersRouter);
app.route("/docker", dockerRouter);
app.route("/registries", registriesRouter);

app.on(["GET", "POST", "PUT"], "/api/inngest", serveInngest({ client: inngest, functions }));

app.get("/", (c) => c.text("OK"));

const httpServer = serve({ fetch: app.fetch, port: 3000 }, (info) => {
	console.log(`Server is running on http://localhost:${info.port}`);
});

const io = new Server(httpServer, {
	cors: {
		origin: env.CORS_ORIGIN,
		credentials: true,
	},
});

setIo(io);

io.on("connection", (socket) => {
	console.log(`Socket connected: ${socket.id}`);
	socket.on("disconnect", () => {
		console.log(`Socket disconnected: ${socket.id}`);
	});
});

export type IoServer = typeof io;
