const BASE_URL = (import.meta.env["VITE_SERVER_URL"] as string | undefined) ?? "http://localhost:3000";

export type AuthUser = {
	id: string;
	name: string;
	email: string;
	role: "ADMIN" | "USER";
};

export type Container = {
	id: string;
	name: string;
	dockerName: string;
	image: string;
	tag: string;
	autoUpdate: boolean;
	currentDigest: string | null;
	latestDigest: string | null;
	hasUpdate: boolean;
	lastCheckedAt: string | null;
	createdAt: string;
	updatedAt: string;
	_count?: { logs: number };
};

export type ContainerLog = {
	id: string;
	containerId: string;
	type: "CHECK" | "UPDATE_AVAILABLE" | "UPDATE_STARTED" | "UPDATE_SUCCESS" | "UPDATE_FAILED" | "ERROR";
	message: string;
	metadata: unknown;
	createdAt: string;
};

export type ContainerWithLogs = Container & { logs: ContainerLog[] };

export type DiscoveredContainer = {
	id: string;
	name: string;
	image: string;
	imageTag: string;
	imageId: string;
	status: string;
	state: string;
	ports: { ip?: string; privatePort: number; publicPort?: number; type: string }[];
	created: number;
};

export type RegistryConfig = {
	id: string;
	registry: string;
	username: string | null;
	createdAt: string;
};

async function request<T>(path: string, options?: RequestInit): Promise<T> {
	const res = await fetch(`${BASE_URL}${path}`, {
		credentials: "include",
		headers: { "Content-Type": "application/json", ...options?.headers },
		...options,
	});

	if (!res.ok) {
		const data = await res.json().catch(() => null);
		throw new Error((data as { error?: string } | null)?.error ?? "Request failed");
	}

	return res.json() as Promise<T>;
}

export const api = {
	auth: {
		checkSetup: () => request<{ needsSetup: boolean }>("/auth/check-setup"),
		setup: (data: { name: string; email: string; password: string }) =>
			request<{ user: AuthUser }>("/auth/setup", { method: "POST", body: JSON.stringify(data) }),
		login: (data: { email: string; password: string }) =>
			request<{ user: AuthUser }>("/auth/login", { method: "POST", body: JSON.stringify(data) }),
		logout: () => request<{ success: boolean }>("/auth/logout", { method: "POST" }),
		me: () => request<{ user: AuthUser | null }>("/auth/me"),
	},
	containers: {
		list: () => request<Container[]>("/containers"),
		get: (id: string) => request<ContainerWithLogs>(`/containers/${id}`),
		create: (data: { name: string; dockerName: string; image: string; tag: string; autoUpdate: boolean }) =>
			request<Container>("/containers", { method: "POST", body: JSON.stringify(data) }),
		update: (id: string, data: { name?: string; tag?: string; autoUpdate?: boolean }) =>
			request<Container>(`/containers/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
		delete: (id: string) => request<{ success: boolean }>(`/containers/${id}`, { method: "DELETE" }),
		check: (id: string) => request<Container>(`/containers/${id}/check`, { method: "POST" }),
		update_image: (id: string) => request<Container>(`/containers/${id}/update`, { method: "POST" }),
	},
	docker: {
		list: () => request<DiscoveredContainer[]>("/docker/containers"),
	},
	registries: {
		list: () => request<RegistryConfig[]>("/registries"),
		create: (data: { registry: string; username?: string; password?: string }) =>
			request<RegistryConfig>("/registries", { method: "POST", body: JSON.stringify(data) }),
		delete: (id: string) => request<{ success: boolean }>(`/registries/${id}`, { method: "DELETE" }),
	},
};
