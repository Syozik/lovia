import { useJoinTrip, useSession } from "@lovia/api";
import type { FriendTrip } from "@lovia/domain";
import { useState } from "react";
import { friendly } from "../navigation";
import { selectTrip } from "../selection";
import { SignIn } from "./signIn";

const NEW = "new";

export function JoinTrip({ token, trip }: { token: string; trip: FriendTrip }) {
    const { data: session, isPending } = useSession();
    const join = useJoinTrip(token);
    const [signingIn, setSigningIn] = useState(false);
    const [picked, setPicked] = useState<string>(trip.joinable[0]?.id ?? NEW);
    const personal = trip.youId !== null;

    if (isPending) return null;

    if (!session) {
        if (signingIn) {
            return (
                <div className="join-gate">
                    <SignIn />
                </div>
            );
        }
        return (
            <section className="panel form">
                <span className="row-title">Join {trip.name}</span>
                <span className="row-note">
                    With an account the trip sits in your own lovia, and you can add plans, documents and expenses.
                </span>
                <button className="btn btn-primary btn-block" onClick={() => setSigningIn(true)}>
                    Sign in or create an account
                </button>
            </section>
        );
    }

    function go() {
        const as = personal || picked === NEW ? {} : { memberId: picked };
        join.mutate(as, {
            onSuccess: (tripId) => {
                selectTrip(tripId);
                window.location.assign("/");
            },
        });
    }

    return (
        <section className="panel form">
            <span className="row-title">{trip.claimed ? `Open ${trip.name}` : `Join ${trip.name}`}</span>
            {personal ? (
                <span className="row-note">
                    {trip.claimed
                        ? "This link has been used to join. If that was you, open the trip."
                        : `You join as ${trip.you}, and the trip appears in your own lovia.`}
                </span>
            ) : (
                <>
                    <span className="row-note">Which one are you?</span>
                    <div className="chips-wrap" role="radiogroup" aria-label="Who you are">
                        {trip.joinable.map((person) => (
                            <button
                                key={person.id}
                                type="button"
                                role="radio"
                                aria-checked={picked === person.id}
                                className={`chip${picked === person.id ? " active" : ""}`}
                                onClick={() => setPicked(person.id)}
                            >
                                {person.name}
                            </button>
                        ))}
                        <button
                            type="button"
                            role="radio"
                            aria-checked={picked === NEW}
                            className={`chip${picked === NEW ? " active" : ""}`}
                            onClick={() => setPicked(NEW)}
                        >
                            {trip.joinable.length > 0 ? "I'm not on the list" : `Join as ${session.user.name}`}
                        </button>
                    </div>
                </>
            )}
            <button className="btn btn-primary btn-block" disabled={join.isPending} onClick={go}>
                {join.isPending ? "One moment…" : trip.claimed ? "Open the trip" : "Join"}
            </button>
            {join.error && <span className="form-error">{friendly(join.error)}</span>}
        </section>
    );
}
