import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";

function AddRegistryForm({ onSuccess }: { onSuccess: () => void }) {
	const [form, setForm] = useState({ registry: "", username: "", password: "" });
	const { mutate, isPending } = useMutation({
		mutationFn: api.registries.create,
		onSuccess: () => {
			toast.success("Registry saved");
			onSuccess();
			setForm({ registry: "", username: "", password: "" });
		},
		onError: (err) => toast.error(err.message),
	});

	return (
		<form
			onSubmit={(e) => {
				e.preventDefault();
				mutate({ registry: form.registry, username: form.username || undefined, password: form.password || undefined });
			}}
			className="grid gap-3 sm:grid-cols-3"
		>
			<div className="flex flex-col gap-1.5">
				<Label htmlFor="registry">Registry host</Label>
				<Input
					id="registry"
					value={form.registry}
					onChange={(e) => setForm((f) => ({ ...f, registry: e.target.value }))}
					placeholder="ghcr.io"
					required
				/>
			</div>
			<div className="flex flex-col gap-1.5">
				<Label htmlFor="username">Username</Label>
				<Input
					id="username"
					value={form.username}
					onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
					placeholder="optional"
				/>
			</div>
			<div className="flex flex-col gap-1.5">
				<Label htmlFor="password">Password / token</Label>
				<Input
					id="password"
					type="password"
					value={form.password}
					onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
					placeholder="optional"
				/>
			</div>
			<div className="sm:col-span-3">
				<Button type="submit" size="sm" disabled={isPending}>
					{isPending ? "Saving…" : "Save registry"}
				</Button>
			</div>
		</form>
	);
}

export default function Settings() {
	const queryClient = useQueryClient();

	const { data: registries, isLoading } = useQuery({
		queryKey: ["registries"],
		queryFn: api.registries.list,
	});

	const { mutate: remove } = useMutation({
		mutationFn: api.registries.delete,
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["registries"] });
			toast.success("Registry removed");
		},
		onError: (err) => toast.error(err.message),
	});

	return (
		<div className="container mx-auto max-w-3xl space-y-6 px-4 py-6">
			<h1 className="text-2xl font-semibold">Settings</h1>

			<Card>
				<CardHeader>
					<CardTitle className="text-base">Registry credentials</CardTitle>
				</CardHeader>
				<CardContent className="space-y-4">
					<p className="text-muted-foreground text-sm">
						Add credentials for private registries. Docker Hub public images work without credentials.
					</p>

					{!isLoading && registries && registries.length > 0 && (
						<div className="space-y-2">
							{registries.map((r) => (
								<div key={r.id} className="flex items-center justify-between rounded-md border px-3 py-2 text-sm">
									<div>
										<span className="font-mono font-medium">{r.registry}</span>
										{r.username && <span className="text-muted-foreground ml-2">({r.username})</span>}
									</div>
									<Button
										variant="ghost"
										size="sm"
										className="text-muted-foreground hover:text-destructive"
										onClick={() => remove(r.id)}
									>
										<Trash2 className="size-4" />
									</Button>
								</div>
							))}
						</div>
					)}

					<div className="border-t pt-4">
						<p className="mb-3 text-sm font-medium">Add registry</p>
						<AddRegistryForm
							onSuccess={() => queryClient.invalidateQueries({ queryKey: ["registries"] })}
						/>
					</div>
				</CardContent>
			</Card>
		</div>
	);
}
