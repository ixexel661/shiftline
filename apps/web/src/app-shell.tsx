import { Outlet, useRouteLoaderData } from "react-router";
import type { AuthUser } from "@/lib/api";
import Header from "@/components/header";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";

export type RootLoaderData = { user: AuthUser };

function RoutedLayout() {
	const { user } = useRouteLoaderData("root") as RootLoaderData;

	return (
		<ThemeProvider
			attribute="class"
			defaultTheme="dark"
			disableTransitionOnChange
			storageKey="vite-ui-theme"
		>
			<div className="grid h-svh grid-rows-[auto_1fr]">
				<Header user={user} />
				<Outlet />
			</div>
			<Toaster richColors />
		</ThemeProvider>
	);
}

export default function AppShell() {
	return <RoutedLayout />;
}
