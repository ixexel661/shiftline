import { useQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { Link } from "react-router";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useSocketRefresh } from "@/hooks/use-socket-refresh";
import { api, type Container } from "@/lib/api";

function StatusBadge({ container }: { container: Container }) {
	if (container.hasUpdate) return <Badge variant="destructive">Update available</Badge>;
	if (container.lastCheckedAt) return <Badge variant="secondary">Up to date</Badge>;
	return <Badge variant="outline">Not checked</Badge>;
}

function ContainerCard({ container }: { container: Container }) {
	return (
		<Link to={`/containers/${container.id}`}>
			<Card className="hover:bg-muted/50 cursor-pointer transition-colors">
				<CardHeader className="pb-2">
					<div className="flex items-start justify-between gap-2">
						<CardTitle className="text-base">{container.name}</CardTitle>
						<StatusBadge container={container} />
					</div>
				</CardHeader>
				<CardContent className="text-muted-foreground space-y-1 text-sm">
					<p className="font-mono">
						{container.image}:{container.tag}
					</p>
					<p>
						{container.lastCheckedAt
							? `Checked ${new Date(container.lastCheckedAt).toLocaleString()}`
							: "Never checked"}
					</p>
				</CardContent>
			</Card>
		</Link>
	);
}

export default function Home() {
	const { data: containers, isLoading } = useQuery({
		queryKey: ["containers"],
		queryFn: api.containers.list,
	});

	useSocketRefresh([["containers"]]);

	const total = containers?.length ?? 0;
	const updatesAvailable = containers?.filter((c) => c.hasUpdate).length ?? 0;
	const neverChecked = containers?.filter((c) => !c.lastCheckedAt).length ?? 0;

	return (
		<div className="container mx-auto max-w-5xl space-y-6 px-4 py-6">
			<div className="flex items-center justify-between">
				<h1 className="text-2xl font-semibold">Dashboard</h1>
				<Link to="/containers" className="text-muted-foreground hover:text-foreground text-sm transition-colors">
					Manage containers →
				</Link>
			</div>

			<div className="grid grid-cols-3 gap-4">
				<Card>
					<CardHeader className="pb-1">
						<CardTitle className="text-muted-foreground text-sm font-normal">Tracked</CardTitle>
					</CardHeader>
					<CardContent>
						<p className="text-3xl font-bold">{isLoading ? "—" : total}</p>
					</CardContent>
				</Card>
				<Card>
					<CardHeader className="pb-1">
						<CardTitle className="text-muted-foreground text-sm font-normal">Updates available</CardTitle>
					</CardHeader>
					<CardContent>
						<p className="text-3xl font-bold text-destructive">{isLoading ? "—" : updatesAvailable}</p>
					</CardContent>
				</Card>
				<Card>
					<CardHeader className="pb-1">
						<CardTitle className="text-muted-foreground text-sm font-normal">Never checked</CardTitle>
					</CardHeader>
					<CardContent>
						<p className="text-3xl font-bold">{isLoading ? "—" : neverChecked}</p>
					</CardContent>
				</Card>
			</div>

			{isLoading && (
				<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
					{Array.from({ length: 3 }).map((_, i) => (
						<Skeleton key={i} className="h-28 rounded-lg" />
					))}
				</div>
			)}

			{!isLoading && updatesAvailable > 0 && (
				<section>
					<h2 className="mb-3 flex items-center gap-2 font-medium">
						<RefreshCw className="text-destructive size-4" />
						Updates available
					</h2>
					<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
						{containers
							?.filter((c) => c.hasUpdate)
							.map((c) => <ContainerCard key={c.id} container={c} />)}
					</div>
				</section>
			)}

			{!isLoading && total > 0 && (
				<section>
					<h2 className="mb-3 font-medium">All containers</h2>
					<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
						{containers?.map((c) => <ContainerCard key={c.id} container={c} />)}
					</div>
				</section>
			)}

			{!isLoading && total === 0 && (
				<Card className="py-12 text-center">
					<CardContent className="text-muted-foreground space-y-2">
						<p>No containers tracked yet.</p>
						<Link to="/discover" className="text-foreground underline underline-offset-4">
							Discover running containers
						</Link>{" "}
						or{" "}
						<Link to="/containers" className="text-foreground underline underline-offset-4">
							add one manually
						</Link>
						.
					</CardContent>
				</Card>
			)}
		</div>
	);
}
