import { io, type Socket } from "socket.io-client";

const BASE_URL = (import.meta.env["VITE_SERVER_URL"] as string | undefined) ?? "http://localhost:3000";

export const socket: Socket = io(BASE_URL, {
	withCredentials: true,
	autoConnect: true,
});
