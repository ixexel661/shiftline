import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { socket } from "@/lib/socket";

export function useSocketRefresh(queryKeys: string[][]) {
	const queryClient = useQueryClient();

	useEffect(() => {
		function refresh() {
			for (const key of queryKeys) {
				queryClient.invalidateQueries({ queryKey: key });
			}
		}

		socket.on("container:status", refresh);
		socket.on("containers:refreshed", refresh);

		return () => {
			socket.off("container:status", refresh);
			socket.off("containers:refreshed", refresh);
		};
	}, [queryClient, queryKeys]);
}
