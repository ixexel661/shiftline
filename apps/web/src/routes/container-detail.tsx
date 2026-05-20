import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, RefreshCw, Rocket } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { useSocketRefresh } from "@/hooks/use-socket-refresh";
import { socket } from "@/lib/socket";
import { api, type ContainerLog } from "@/lib/api";

const LOG_TYPE_BADGE: Record<ContainerLog["type"], { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
	CHECK: { label: "Check", variant: "secondary" },
	UPDATE_AVAILABLE: { label: "Update", variant: "destructive" },
	UPDATE_STARTED: { label: "Updating", variant: "default" },
	UPDATE_SUCCESS: { label: "Success", variant: "secondary" },
	UPDATE_FAILED: { label: "Failed", variant: "destructive" },
	ERROR: { label: "Error", variant: "destructive" },
};

export default function ContainerDetail() {
	const { id } = useParams<{ id: string }>();
	const queryClient = useQueryClient();
	const [liveMessage, setLiveMessage] = useState<string | null>(null);

	const { data: container, isLoading } = useQuery({
		queryKey: ["container", id],
		queryFn: () => api.containers.get(id!),
		enabled: !!id,
	});

	useSocketRefresh([["container", id!], ["containers"]]);

	useEffect(() => {
		function onUpdating({ id: cId, message }: { id: string; message: string }) {
			if (cId === id) setLiveMessage(message);
		}
		function onStatus({ id: cId }: { id: string }) {
			if (cId === id) {
				setLiveMessage(null);
				queryClient.invalidateQueries({ queryKey: ["container", id] });
			}
		}
		socket.on("container:updating", onUpdating);
		socket.on("container:status", onStatus);
		return () => {
			socket.off("container:updating", onUpdating);
			socket.off("container:status", onStatus);
		};
	}, [id, queryClient]);

	const { mutate: check, isPending: isChecking } = useMutation({
		mutationFn: () => api.containers.check(id!),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["container", id] });
			toast.success("Check complete");
		},
		onError: (err) => toast.error(err.message),
	});

	const { mutate: update, isPending: isUpdating } = useMutation({
		mutationFn: () => api.containers.update_image(id!),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["container", id] });
			toast.success("Container updated");
		},
		onError: (err) => toast.error(err.message),
	});

	const { mutate: patch } = useMutation({
		mutationFn: (data: { autoUpdate: boolean }) => api.containers.update(id!, data),
		onSuccess: (updated) => {
			queryClient.setQueryData(["container", id], (old: typeof container) =>
				old ? { ...old, ...updated } : old,
			);
		},
		onError: (err) => toast.error(err.message),
	});

	if (isLoading) {
		return (
			<div className="container mx-auto max-w-3xl space-y-4 px-4 py-6">
				<Skeleton className="h-8 w-48" />
				<Skeleton className="h-36 rounded-lg" />
				<Skeleton className="h-64 rounded-lg" />
			</div>
		);
	}

	if (!container) {
		return (
			<div className="container mx-auto max-w-3xl px-4 py-6">
				<p className="text-muted-foreground">Container not found.</p>
			</div>
		);
	}

	return (
		<div className="container mx-auto max-w-3xl space-y-4 px-4 py-6">
			<div className="flex items-center gap-3">
				<Link to="/containers" className="text-muted-foreground hover:text-foreground transition-colors">
					<ArrowLeft className="size-4" />
				</Link>
				<h1 className="text-2xl font-semibold">{container.name}</h1>
				{container.hasUpdate && <Badge variant="destructive">Update available</Badge>}
			</div>

			<Card>
				<CardHeader>
					<div className="flex items-center justify-between">
						<CardTitle className="text-base">Status</CardTitle>
						<div className="flex gap-2">
							<Button
								size="sm"
								variant="outline"
								onClick={() => check()}
								disabled={isChecking || isUpdating}
							>
								<RefreshCw className={`size-4 ${isChecking ? "animate-spin" : ""}`} />
								Check
							</Button>
							{container.hasUpdate && (
								<Button size="sm" onClick={() => update()} disabled={isUpdating || isChecking}>
									<Rocket className="size-4" />
									Update
								</Button>
							)}
						</div>
					</div>
				</CardHeader>
				<CardContent className="text-sm space-y-2">
					<div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
						<span className="text-muted-foreground">Docker name</span>
						<span className="font-mono">{container.dockerName}</span>
						<span className="text-muted-foreground">Image</span>
						<span className="font-mono">
							{container.image}:{container.tag}
						</span>
						<span className="text-muted-foreground">Current digest</span>
						<span className="font-mono text-xs">{container.currentDigest?.slice(0, 19) ?? "—"}</span>
						<span className="text-muted-foreground">Latest digest</span>
						<span className="font-mono text-xs">{container.latestDigest?.slice(0, 19) ?? "—"}</span>
						<span className="text-muted-foreground">Last checked</span>
						<span>
							{container.lastCheckedAt ? new Date(container.lastCheckedAt).toLocaleString() : "Never"}
						</span>
					</div>
					{liveMessage && (
						<p className="text-muted-foreground border-t pt-2 text-xs">
							<RefreshCw className="mr-1 inline size-3 animate-spin" />
							{liveMessage}
						</p>
					)}
				</CardContent>
			</Card>

			<Card>
				<CardHeader>
					<CardTitle className="text-base">Settings</CardTitle>
				</CardHeader>
				<CardContent>
					<div className="flex items-center justify-between">
						<div>
							<Label>Auto-update</Label>
							<p className="text-muted-foreground text-sm">
								Automatically pull and restart when an update is found.
							</p>
						</div>
						<Switch
							checked={container.autoUpdate}
							onCheckedChange={(checked) => patch({ autoUpdate: checked })}
						/>
					</div>
				</CardContent>
			</Card>

			<Card>
				<CardHeader>
					<CardTitle className="text-base">Activity log</CardTitle>
				</CardHeader>
				<CardContent>
					{container.logs.length === 0 ? (
						<p className="text-muted-foreground text-sm">No activity yet.</p>
					) : (
						<div className="space-y-2">
							{container.logs.map((log) => {
								const meta = LOG_TYPE_BADGE[log.type];
								return (
									<div key={log.id} className="flex items-start gap-3 text-sm">
										<Badge variant={meta.variant} className="mt-0.5 shrink-0 text-xs">
											{meta.label}
										</Badge>
										<div className="min-w-0 flex-1">
											<p>{log.message}</p>
											<p className="text-muted-foreground text-xs">
												{new Date(log.createdAt).toLocaleString()}
											</p>
										</div>
									</div>
								);
							})}
						</div>
					)}
				</CardContent>
			</Card>
		</div>
	);
}
