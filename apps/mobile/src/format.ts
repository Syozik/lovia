export function friendly(error: Error | null | undefined): string | null {
    return error ? error.message.replace(/^API \d+: /, "") : null;
}

export function parseAmount(text: string): number | null {
    const amount = Number(text.trim().replace(",", "."));
    return text.trim() !== "" && Number.isFinite(amount) && amount > 0 ? Math.round(amount * 100) : null;
}

export function amountText(cents: number): string {
    return (cents / 100).toFixed(2);
}

export function when(instant: string): string {
    const date = new Date(instant);
    const pad = (value: number) => String(value).padStart(2, "0");
    const month = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][date.getMonth()] ?? "";
    return `${date.getDate()} ${month}, ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
