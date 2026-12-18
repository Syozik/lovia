type ShotProps = {
    name: string;
    alt: string;
    width: number;
    height: number;
    className: string;
};

function Shot({ name, alt, width, height, className }: ShotProps) {
    return (
        <div className={className}>
            {(["light", "dark"] as const).map((theme) => (
                <img
                    key={theme}
                    className={`about-img ${theme}`}
                    src={`/screens/${name}-${theme}.webp`}
                    alt={theme === "light" ? alt : ""}
                    width={width}
                    height={height}
                    loading="lazy"
                />
            ))}
        </div>
    );
}

const FEATURES = [
    {
        kicker: "Trip",
        title: "The whole trip at a glance",
        text: "A countdown, what's next, to-dos with an owner and a due date, and where you're staying: address, check-in time, wifi and door code.",
        shot: "trip",
        alt: "The trip screen with a countdown, the next plan item, to-dos and the stay",
    },
    {
        kicker: "Plan",
        title: "A plan for every day",
        text: "Flights, check-ins, dinners and ideas for the day, in order. Mark what's booked and attach the ticket to the plan item it belongs to.",
        shot: "plan",
        alt: "The plan screen with a day picker and that day's timeline",
    },
    {
        kicker: "Documents",
        title: "Tickets and bookings, offline",
        text: "Keep boarding passes, booking confirmations and passport scans next to the plan. Choose who sees each one. On the phone they open without a connection.",
        shot: "docs",
        alt: "The documents screen with travel, booking and personal documents",
    },
    {
        kicker: "Money",
        title: "Who paid, and who owes whom",
        text: "Add what each person paid and lovia splits it and works out the fewest payments to settle up. Set a budget and see what's left.",
        shot: "money",
        alt: "The money screen with the group's spending, expenses and who owes whom",
    },
    {
        kicker: "Together",
        title: "Share a link, decide together",
        text: "Send one link to the group. Friends can just look, or join with an account to add their own plans, documents and expenses, and vote on ideas.",
        shot: "together",
        alt: "The ideas and people sections with a vote in progress and share links",
    },
];

const ALSO = [
    "Today mode during the trip",
    "Reminders for to-dos and booked plan items",
    "Read a booking's details from its PDF",
    "Send trip expenses to lofit",
];

const APK_URL = "https://github.com/Syozik/lovia/releases/latest/download/lovia.apk";

export function About() {
    return (
        <main className="about">
            <div className="about-page">
                <header className="about-top">
                    <a className="wordmark about-mark" href="/about">
                        lovia
                    </a>
                    <a className="btn btn-ghost" href="/">
                        Sign in
                    </a>
                </header>

                <section className="about-hero">
                    <span className="kicker kicker-accent">Trip planner</span>
                    <h1 className="about-title">Everything for the trip, in one place.</h1>
                    <p className="about-lead">
                        lovia keeps a trip's plan, documents, to-dos and shared costs together, for you and the friends
                        you travel with.
                    </p>
                    <div className="about-actions">
                        <a className="btn btn-primary about-cta" href="/">
                            Create an account
                        </a>
                        <a className="btn btn-secondary about-cta" href={APK_URL}>
                            Download for Android
                        </a>
                    </div>
                </section>

                <Shot
                    name="desktop"
                    alt="lovia on a desktop, showing a trip's countdown, next plan item, stay, ideas and people"
                    width={1920}
                    height={1200}
                    className="about-wide"
                />

                {FEATURES.map((feature) => (
                    <section key={feature.kicker} className="about-feature">
                        <div className="about-copy">
                            <span className="kicker kicker-accent">{feature.kicker}</span>
                            <h2 className="about-heading">{feature.title}</h2>
                            <p className="about-text">{feature.text}</p>
                        </div>
                        <Shot name={feature.shot} alt={feature.alt} width={780} height={1688} className="about-phone" />
                    </section>
                ))}

                <section className="about-also">
                    <span className="kicker">Also</span>
                    <ul className="about-list">
                        {ALSO.map((item) => (
                            <li key={item}>{item}</li>
                        ))}
                    </ul>
                </section>

                <footer className="about-foot">
                    <span className="wordmark">lovia</span>
                    <a className="btn btn-primary" href="/">
                        Create an account
                    </a>
                </footer>
            </div>
        </main>
    );
}
