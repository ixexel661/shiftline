import { createBrowserRouter, redirect } from "react-router";
import { api } from "@/lib/api";
import AppShell from "./app-shell";
import ContainerDetail from "./routes/container-detail";
import Containers from "./routes/containers";
import Discover from "./routes/discover";
import Home from "./routes/home";
import Login from "./routes/login";
import Settings from "./routes/settings";
import Setup from "./routes/setup";

async function requireAuth() {
	try {
		const { user } = await api.auth.me();
		if (!user) {
			const { needsSetup } = await api.auth.checkSetup();
			return redirect(needsSetup ? "/setup" : "/login");
		}
		return { user };
	} catch {
		return redirect("/login");
	}
}

async function setupLoader() {
	try {
		const { needsSetup } = await api.auth.checkSetup();
		if (!needsSetup) return redirect("/login");
	} catch {}
	return null;
}

async function loginLoader() {
	try {
		const { user } = await api.auth.me();
		if (user) return redirect("/");
		const { needsSetup } = await api.auth.checkSetup();
		if (needsSetup) return redirect("/setup");
	} catch {}
	return null;
}

function NotFound() {
	return (
		<main className="container mx-auto max-w-3xl px-4 py-8">
			<h1 className="text-2xl font-semibold">404</h1>
			<p className="text-muted-foreground">The requested page could not be found.</p>
		</main>
	);
}

export const router = createBrowserRouter([
	{
		path: "/",
		element: <AppShell />,
		loader: requireAuth,
		id: "root",
		children: [
			{ index: true, element: <Home /> },
			{ path: "containers", element: <Containers /> },
			{ path: "containers/:id", element: <ContainerDetail /> },
			{ path: "discover", element: <Discover /> },
			{ path: "settings", element: <Settings /> },
			{ path: "*", element: <NotFound /> },
		],
	},
	{ path: "/setup", element: <Setup />, loader: setupLoader },
	{ path: "/login", element: <Login />, loader: loginLoader },
]);
