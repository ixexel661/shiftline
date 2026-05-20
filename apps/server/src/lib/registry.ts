import type { RegistryConfig } from "../routes/registries";

type ParsedImage = {
	registry: string;
	repository: string;
	tag: string;
};

export function parseImageRef(image: string, tag: string): ParsedImage {
	const knownRegistries = ["ghcr.io", "gcr.io", "quay.io", "mcr.microsoft.com"];

	const firstSegment = image.split("/")[0] ?? "";
	const isCustomRegistry = firstSegment.includes(".") || firstSegment.includes(":");

	if (isCustomRegistry || knownRegistries.some((r) => image.startsWith(r))) {
		const slashIdx = image.indexOf("/");
		return {
			registry: image.slice(0, slashIdx),
			repository: image.slice(slashIdx + 1),
			tag,
		};
	}

	const repository = image.includes("/") ? image : `library/${image}`;
	return { registry: "registry-1.docker.io", repository, tag };
}

async function getDockerHubToken(repository: string, credentials?: RegistryConfig): Promise<string> {
	const scope = `repository:${repository}:pull`;
	const url = `https://auth.docker.io/token?service=registry.docker.io&scope=${encodeURIComponent(scope)}`;

	const headers: Record<string, string> = {};
	if (credentials?.username && credentials.password) {
		const encoded = Buffer.from(`${credentials.username}:${credentials.password}`).toString("base64");
		headers["Authorization"] = `Basic ${encoded}`;
	}

	const res = await fetch(url, { headers });
	if (!res.ok) throw new Error(`Docker Hub auth failed: ${res.status}`);

	const data = (await res.json()) as { token: string };
	return data.token;
}

async function getBasicAuthHeader(credentials: RegistryConfig): Promise<string> {
	const encoded = Buffer.from(`${credentials.username ?? ""}:${credentials.password ?? ""}`).toString("base64");
	return `Basic ${encoded}`;
}

async function fetchManifestDigest(
	registry: string,
	repository: string,
	tag: string,
	credentials?: RegistryConfig,
): Promise<string | null> {
	const isDockerHub = registry === "registry-1.docker.io";

	let authHeader: string | undefined;
	if (isDockerHub) {
		const token = await getDockerHubToken(repository, credentials);
		authHeader = `Bearer ${token}`;
	} else if (credentials?.username) {
		authHeader = await getBasicAuthHeader(credentials);
	}

	const url = `https://${registry}/v2/${repository}/manifests/${tag}`;
	const res = await fetch(url, {
		headers: {
			Accept: [
				"application/vnd.docker.distribution.manifest.v2+json",
				"application/vnd.docker.distribution.manifest.list.v2+json",
				"application/vnd.oci.image.manifest.v1+json",
				"application/vnd.oci.image.index.v1+json",
			].join(", "),
			...(authHeader ? { Authorization: authHeader } : {}),
		},
	});

	if (!res.ok) {
		if (res.status === 404) return null;
		throw new Error(`Registry check failed for ${registry}/${repository}:${tag} — HTTP ${res.status}`);
	}

	const digest = res.headers.get("docker-content-digest");
	return digest;
}

export type UpdateCheckResult = {
	hasUpdate: boolean;
	latestDigest: string | null;
	error?: string;
};

export async function checkForUpdate(
	image: string,
	tag: string,
	currentDigest: string | null,
	registryConfigs: RegistryConfig[],
): Promise<UpdateCheckResult> {
	const parsed = parseImageRef(image, tag);
	const credentials = registryConfigs.find((r) => r.registry === parsed.registry);

	try {
		const latestDigest = await fetchManifestDigest(parsed.registry, parsed.repository, parsed.tag, credentials);

		if (!latestDigest) {
			return { hasUpdate: false, latestDigest: null, error: "Could not fetch manifest" };
		}

		const hasUpdate = currentDigest !== null && currentDigest !== latestDigest;
		return { hasUpdate, latestDigest };
	} catch (err) {
		return {
			hasUpdate: false,
			latestDigest: null,
			error: err instanceof Error ? err.message : "Unknown error",
		};
	}
}
