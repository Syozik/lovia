export type IsoDate = string;
export type ClockTime = string;
export type Cents = number;

export type Member = {
    id: string;
    name: string;
    isOwner: boolean;
    isMe: boolean;
    joined: boolean;
    link: string | null;
};

export type PlanItem = {
    id: string;
    day: IsoDate;
    time: ClockTime | null;
    name: string;
    note: string;
    fixed: boolean;
    documentId: string | null;
};

export type Stay = {
    place: string;
    address: string;
    checkIn: string;
    checkOut: string;
    wifi: string;
    doorCode: string;
    notes: string;
};

export type BookingDraft = {
    name: string;
    kind: DocKind;
    plan: { day: string; time: string | null; name: string; note: string }[];
    expense: { name: string; amount: Cents; day: string } | null;
};

export type IdeaOption = { id: string; label: string; votes: string[] };

export type Idea = {
    id: string;
    title: string;
    note: string;
    closed: boolean;
    multi: boolean;
    options: IdeaOption[];
};

export type Todo = {
    id: string;
    name: string;
    due: IsoDate | null;
    ownerId: string | null;
    shared: boolean;
    done: boolean;
};

export type DocKind = "travel" | "booking" | "personal";

export type Audience = "all" | string[];

export type SharedDocument = {
    id: string;
    name: string;
    kind: DocKind;
    mime: string;
    size: number;
    addedOn: IsoDate;
};

export type TripDocument = SharedDocument & { sharedWith: Audience; mine: boolean };

export type TripRole = "owner" | "member";

export type FriendTrip = {
    name: string;
    startsOn: IsoDate;
    endsOn: IsoDate;
    you: string | null;
    youId: string | null;
    owner: string;
    people: string[];
    tripId: string;
    joinable: { id: string; name: string }[];
    claimed: boolean;
    members: { id: string; name: string; isOwner: boolean }[];
    plan: PlanItem[];
    documents: SharedDocument[];
    stay: Stay | null;
    ideas: Idea[];
    expenses: Expense[];
};

export type ExpenseKind = "expense" | "payment";

export type Expense = {
    id: string;
    kind: ExpenseKind;
    name: string;
    amount: Cents;
    day: IsoDate;
    paidBy: string;
    sharedBy: string[];
    addedBy: string | null;
};

export type TripSync = { syncedAt: string | null; error: string | null };

export type LofitAccount = { id: string; name: string; currency: string };

export type LofitStatus = {
    available: boolean;
    connected: boolean;
    accountId: string | null;
    accounts: LofitAccount[];
};

export type TripSummary = {
    id: string;
    name: string;
    startsOn: IsoDate;
    endsOn: IsoDate;
    budget: Cents | null;
    archived: boolean;
    role: TripRole;
    memberNames: string[];
    planCount: number;
    todoCount: number;
    todoDone: number;
};

export type Trip = {
    id: string;
    name: string;
    startsOn: IsoDate;
    endsOn: IsoDate;
    budget: Cents | null;
    archived: boolean;
    role: TripRole;
    link: string | null;
    lofit: TripSync | null;
    stay: Stay | null;
    ideas: Idea[];
    members: Member[];
    plan: PlanItem[];
    todos: Todo[];
    documents: TripDocument[];
    expenses: Expense[];
};
