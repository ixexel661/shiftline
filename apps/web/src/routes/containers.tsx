import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, X } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useSocketRefresh } from "@/hooks/use-socket-refresh";
import { api, type Container } from "@/lib/api";

function StatusBadge({ container }: { container: Container }) {
	if (container.hasUpdate) return <Badge variant="destructive">Update available</Badge>;
	if (container.lastCheckedAt) return <Badge variant="secondary">Up to date</Badge>;
	return <Badge variant="outline">Not checked</Badge>;
}

function AddContainerForm({ onClose }: { onClose: () => void }) {
	const queryClient = useQueryClient();
	const [form, setForm] = useState({ name: "", dockerName: "", image: "", tag: "latest", autoUpdate: false });

	const { mutate, isPending } = useMutation({
		mutationFn: api.containers.create,
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["containers"] });
			toast.success("Container added");
			onClose();
		},
		onError: (err) => toast.error(err.message),
	});

	return (
		<Card>
			<CardHeader>
				<div className="flex items-center justify-between">
					<CardTitle className="text-base">Add container</CardTitle>
					<Button variant="ghost" size="sm" onClick={onClose}>
						<X className="size-4" />
					</Button>
				</div>
			</CardHeader>
			<CardContent>
				<form
					onSubmit={(e) => {
						e.preventDefault();
						mutate(form);
					}}
					className="grid gap-3 sm:grid-cols-2"
				>
					<div className="flex flex-col gap-1.5">
						<Label htmlFor="name">Display name</Label>
						<Input
							id="name"
							value={form.name}
							onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
							placeholder="Nginx Proxy"
							required
						/>
					</div>
					<div className="flex flex-col gap-1.5">
						<Label htmlFor="dockerName">Docker container name</Label>
						<Input
							id="dockerName"
							value={form.dockerName}
							onChange={(e) => setForm((f) => ({ ...f, dockerName: e.target.value }))}
							placeholder="nginx-proxy"
							required
						/>
					</div>
					<div className="flex flex-col gap-1.5">
						<Label htmlFor="image">Image</Label>
						<Input
							id="image"
							value={form.image}
							onChange={(e) => setForm((f) => ({ ...f, image: e.target.value }))}
							placeholder="nginx"
							required
						/>
					</div>
					<div className="flex flex-col gap-1.5">
						<Label htmlFor="tag">Tag</Label>
						<Input
							id="tag"
							value={form.tag}
							onChange={(e) => setForm((f) => ({ ...f, tag: e.target.value }))}
							placeholder="latest"
						/>
					</div>
					<div className="sm:col-span-2">
						<Button type="submit" disabled={isPending}>
							{isPending ? "Adding…" : "Add container"}
						</Button>
					</div>
				</form>
			</CardContent>
		</Card>
	);
}

function ContainerRow({ container }: { container: Container & { _count?: { logs: number } } }) {
	const queryClient = useQueryClient();

	const { mutate: remove } = useMutation({
		mutationFn: () => api.containers.delete(container.id),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["containers"] });
			toast.success("Removed from monitoring");
		},
		onError: (err) => toast.error(err.message),
	});

	return (
		<div className="flex items-center justify-between gap-4 rounded-lg border px-4 py-3">
			<div className="min-w-0 flex-1">
				<div className="flex items-center gap-2">
					<Link to={`/containers/${container.id}`} className="font-medium hover:underline">
						{container.name}
					</Link>
					<StatusBadge container={container} />
					{container.autoUpdate && (
						<Badge variant="outline" className="text-xs">
							Auto-update
						</Badge>
					)}
				</div>
				<p className="text-muted-foreground mt-0.5 font-mono text-sm">
					{container.image}:{container.tag}
				</p>
			</div>
			<div className="text-muted-foreground shrink-0 text-right text-xs">
				<p>{container.lastCheckedAt ? new Date(container.lastCheckedAt).toLocaleString() : "Never checked"}</p>
				<p>{container._count?.logs ?? 0} log entries</p>
			</div>
			<Button
				variant="ghost"
				size="sm"
				onClick={() => remove()}
				className="text-muted-foreground hover:text-destructive shrink-0"
			>
				<X className="size-4" />
			</Button>
		</div>
	);
}

export default function Containers() {
	const [showForm, setShowForm] = useState(false);

	const { data: containers, isLoading } = useQuery({
		queryKey: ["containers"],
		queryFn: api.containers.list,
	});

	useSocketRefresh([["containers"]]);

	return (
		<div className="container mx-auto max-w-4xl space-y-4 px-4 py-6">
			<div className="flex items-center justify-between">
				<h1 className="text-2xl font-semibold">Containers</h1>
				<Button onClick={() => setShowForm((v) => !v)} size="sm">
					<Plus className="size-4" />
					Add container
				</Button>
			</div>

			{showForm && <AddContainerForm onClose={() => setShowForm(false)} />}

			{isLoading && (
				<div className="space-y-2">
					{Array.from({ length: 3 }).map((_, i) => (
						<Skeleton key={i} className="h-16 rounded-lg" />
					))}
				</div>
			)}

			{!isLoading && containers && containers.length > 0 && (
				<div className="space-y-2">
					{containers.map((c) => (
						<ContainerRow key={c.id} container={c} />
					))}
				</div>
			)}

			{!isLoading && containers?.length === 0 && !showForm && (
				<Card className="py-10 text-center">
					<CardContent className="text-muted-foreground">
						No containers tracked yet. Click "Add container" or{" "}
						<Link to="/discover" className="text-foreground underline underline-offset-4">
							discover running containers
						</Link>
						.
					</CardContent>
				</Card>
			)}
		</div>
	);
}
