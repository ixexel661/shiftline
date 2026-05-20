import type { Server } from "socket.io";

let _io: Server | null = null;

export function setIo(io: Server) {
	_io = io;
}

export function emitSocket(event: string, data: unknown) {
	_io?.emit(event, data);
}
