import Dockerode from "dockerode";

const socketPath =
	process.env["DOCKER_SOCKET"] ?? (process.platform === "win32" ? "//./pipe/docker_engine" : "/var/run/docker.sock");

export const docker = new Dockerode({ socketPath });

export type RunningContainer = {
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

export async function listRunningContainers(): Promise<RunningContainer[]> {
	const containers = await docker.listContainers({ all: false });

	return containers.map((c) => {
		const rawImage = c.Image ?? "";
		const [imageName, imageTag] = rawImage.includes(":") ? rawImage.split(":") : [rawImage, "latest"];

		return {
			id: c.Id,
			name: (c.Names?.[0] ?? "").replace(/^\//, ""),
			image: imageName ?? rawImage,
			imageTag: imageTag ?? "latest",
			imageId: c.ImageID,
			status: c.Status,
			state: c.State,
			ports: (c.Ports ?? []).map((p) => ({
				ip: p.IP,
				privatePort: p.PrivatePort,
				publicPort: p.PublicPort,
				type: p.Type,
			})),
			created: c.Created,
		};
	});
}

export type ContainerInspect = Awaited<ReturnType<typeof inspectContainer>>;

export async function inspectContainer(nameOrId: string) {
	const container = docker.getContainer(nameOrId);
	return container.inspect();
}

export async function pullImage(
	image: string,
	tag: string,
	onProgress?: (event: { status: string; progress?: string }) => void,
): Promise<void> {
	const imageRef = `${image}:${tag}`;
	await new Promise<void>((resolve, reject) => {
		docker.pull(imageRef, (err: Error | null, stream: NodeJS.ReadableStream) => {
			if (err) return reject(err);
			docker.modem.followProgress(
				stream,
				(finalErr: Error | null) => {
					if (finalErr) reject(finalErr);
					else resolve();
				},
				(event: { status: string; progress?: string }) => {
					onProgress?.(event);
				},
			);
		});
	});
}

export async function recreateContainer(nameOrId: string): Promise<void> {
	const inspect = await inspectContainer(nameOrId);
	const container = docker.getContainer(nameOrId);

	await container.stop().catch(() => {});
	await container.remove();

	const newContainer = await docker.createContainer({
		name: inspect.Name.replace(/^\//, ""),
		Image: inspect.Config.Image,
		Env: inspect.Config.Env ?? [],
		ExposedPorts: inspect.Config.ExposedPorts ?? {},
		Volumes: inspect.Config.Volumes ?? {},
		Entrypoint: inspect.Config.Entrypoint ?? undefined,
		Cmd: inspect.Config.Cmd ?? undefined,
		Labels: inspect.Config.Labels ?? {},
		HostConfig: inspect.HostConfig,
		NetworkingConfig: {
			EndpointsConfig: inspect.NetworkSettings.Networks,
		},
	});

	await newContainer.start();
}

export async function getImageDigest(nameOrId: string): Promise<string | null> {
	try {
		const container = docker.getContainer(nameOrId);
		const info = await container.inspect();
		const imageId = info.Image;
		const image = docker.getImage(imageId);
		const imageInfo = await image.inspect();
		const repoDigests = imageInfo.RepoDigests;
		return repoDigests?.[0]?.split("@")[1] ?? null;
	} catch {
		return null;
	}
}
