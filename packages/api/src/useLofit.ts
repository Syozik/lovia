import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { disconnectLofit, fetchLofit, setLofitAccount, setTripLofit } from "./lofit";

const LOFIT = ["lofit"] as const;

export function useLofit() {
    return useQuery({ queryKey: LOFIT, queryFn: fetchLofit });
}

export function useLofitAccount() {
    const client = useQueryClient();
    return useMutation({
        mutationFn: setLofitAccount,
        onSuccess: () => client.invalidateQueries({ queryKey: LOFIT }),
    });
}

export function useDisconnectLofit() {
    const client = useQueryClient();
    return useMutation({
        mutationFn: disconnectLofit,
        onSuccess: () => {
            void client.invalidateQueries({ queryKey: LOFIT });
            void client.invalidateQueries({ queryKey: ["trip"] });
        },
    });
}

export function useTripLofit(tripId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (on: boolean) => setTripLofit(tripId, on),
        onSuccess: (trip) => client.setQueryData(["trip", trip.id], trip),
    });
}
