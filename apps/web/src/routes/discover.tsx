import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { api, type DiscoveredContainer } from "@/lib/api";

function ContainerRow({
	container,
	trackedDockerNames,
}: {
	container: DiscoveredContainer;
	trackedDockerNames: Set<string>;
}) {
	const queryClient = useQueryClient();
	const isTracked = trackedDockerNames.has(container.name);

	const { mutate, isPending } = useMutation({
		mutationFn: () =>
			api.containers.create({
				name: container.name,
				dockerName: container.name,
				image: container.image,
				tag: container.imageTag,
				autoUpdate: false,
			}),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["containers"] });
			toast.success(`${container.name} added to monitoring`);
		},
		onError: (err) => toast.error(err.message),
	});

	const ports = container.ports
		.filter((p) => p.publicPort)
		.map((p) => `${p.publicPort}→${p.privatePort}/${p.type}`)
		.join(", ");

	return (
		<div className="flex items-center gap-4 rounded-lg border px-4 py-3">
			<div className="min-w-0 flex-1">
				<div className="flex items-center gap-2">
					<span className="font-medium">{container.name}</span>
					<Badge variant={container.state === "running" ? "secondary" : "outline"} className="text-xs">
						{container.state}
					</Badge>
					{isTracked && (
						<Badge variant="outline" className="text-xs">
							Tracked
						</Badge>
					)}
				</div>
				<p className="text-muted-foreground font-mono text-sm">
					{container.image}:{container.imageTag}
				</p>
				{ports && <p className="text-muted-foreground text-xs">{ports}</p>}
			</div>
			<Button size="sm" variant="outline" onClick={() => mutate()} disabled={isTracked || isPending}>
				<Plus className="size-4" />
				{isTracked ? "Tracked" : "Add"}
			</Button>
		</div>
	);
}

export default function Discover() {
	const { data: running, isLoading: isLoadingRunning, error } = useQuery({
		queryKey: ["docker-containers"],
		queryFn: api.docker.list,
	});

	const { data: tracked } = useQuery({
		queryKey: ["containers"],
		queryFn: api.containers.list,
	});

	const trackedDockerNames = new Set(tracked?.map((c) => c.dockerName) ?? []);

	return (
		<div className="container mx-auto max-w-4xl space-y-4 px-4 py-6">
			<div>
				<h1 className="text-2xl font-semibold">Discover</h1>
				<p className="text-muted-foreground mt-1 text-sm">
					All containers currently running on this host. Click "Add" to start monitoring one.
				</p>
			</div>

			{isLoadingRunning && (
				<div className="space-y-2">
					{Array.from({ length: 4 }).map((_, i) => (
						<Skeleton key={i} className="h-16 rounded-lg" />
					))}
				</div>
			)}

			{error && (
				<Card>
					<CardContent className="py-8 text-center">
						<p className="text-destructive text-sm">
							Could not connect to Docker. Make sure the server has access to the Docker socket.
						</p>
					</CardContent>
				</Card>
			)}

			{!isLoadingRunning && running && running.length > 0 && (
				<div className="space-y-2">
					{running.map((c) => (
						<ContainerRow key={c.id} container={c} trackedDockerNames={trackedDockerNames} />
					))}
				</div>
			)}

			{!isLoadingRunning && !error && running?.length === 0 && (
				<Card>
					<CardHeader>
						<CardTitle className="text-base">No containers found</CardTitle>
					</CardHeader>
					<CardContent>
						<p className="text-muted-foreground text-sm">No running Docker containers detected on this host.</p>
					</CardContent>
				</Card>
			)}
		</div>
	);
}
