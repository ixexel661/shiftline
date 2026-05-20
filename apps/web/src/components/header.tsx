import { NavLink, useNavigate } from "react-router";
import type { AuthUser } from "@/lib/api";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { ModeToggle } from "./mode-toggle";

interface HeaderProps {
	user: AuthUser;
}

const links = [
	{ to: "/", label: "Dashboard", end: true },
	{ to: "/containers", label: "Containers", end: false },
	{ to: "/discover", label: "Discover", end: false },
	{ to: "/settings", label: "Settings", end: false },
] as const;

export default function Header({ user }: HeaderProps) {
	const navigate = useNavigate();

	async function handleLogout() {
		await api.auth.logout();
		await navigate("/login");
	}

	return (
		<div>
			<div className="flex flex-row items-center justify-between px-3 py-1.5">
				<div className="flex items-center gap-3">
					<img src="/logo.png" alt="Shiftline" className="h-7 w-7 object-contain" />
					<nav className="flex gap-1">
						{links.map(({ to, label, end }) => (
							<NavLink
								key={to}
								to={to}
								end={end}
								className={({ isActive }) =>
									`rounded px-3 py-1.5 text-sm transition-colors ${
										isActive
											? "bg-muted font-medium"
											: "text-muted-foreground hover:text-foreground"
									}`
								}
							>
								{label}
							</NavLink>
						))}
					</nav>
				</div>
				<div className="flex items-center gap-2">
					<span className="text-muted-foreground text-sm">{user.name}</span>
					<Button variant="outline" size="sm" onClick={handleLogout}>
						Sign out
					</Button>
					<ModeToggle />
				</div>
			</div>
			<hr />
		</div>
	);
}
