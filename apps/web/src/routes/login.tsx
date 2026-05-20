import { useState } from "react";
import { useNavigate } from "react-router";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";

export default function Login() {
	const navigate = useNavigate();
	const [error, setError] = useState<string | null>(null);
	const [isLoading, setIsLoading] = useState(false);

	async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
		e.preventDefault();
		setError(null);

		const form = new FormData(e.currentTarget);
		const email = form.get("email") as string;
		const password = form.get("password") as string;

		setIsLoading(true);
		try {
			await api.auth.login({ email, password });
			await navigate("/");
		} catch (err) {
			setError(err instanceof Error ? err.message : "Something went wrong");
		} finally {
			setIsLoading(false);
		}
	}

	return (
		<div className="flex min-h-svh items-center justify-center p-4">
			<div className="w-full max-w-sm space-y-6">
				<div className="flex flex-col items-center gap-3">
					<img src="/logo.png" alt="Shiftline" className="h-24 w-24 object-contain" />
					<div className="text-center">
						<h1 className="text-2xl font-bold">Shiftline</h1>
						<p className="text-muted-foreground text-sm">Docker container update manager</p>
					</div>
				</div>

				<Card>
					<CardContent className="pt-6">
						<form onSubmit={handleSubmit} className="flex flex-col gap-4">
							<div className="flex flex-col gap-1.5">
								<Label htmlFor="email">Email</Label>
								<Input id="email" name="email" type="email" placeholder="you@example.com" required />
							</div>
							<div className="flex flex-col gap-1.5">
								<Label htmlFor="password">Password</Label>
								<Input id="password" name="password" type="password" required />
							</div>
							{error && <p className="text-destructive text-sm">{error}</p>}
							<Button type="submit" disabled={isLoading}>
								{isLoading ? "Signing in…" : "Sign in"}
							</Button>
						</form>
					</CardContent>
				</Card>
			</div>
		</div>
	);
}
