export type Wallet = {
    id: string;
    name: string;
    balance: number;
    openingBalance?: number;
    owner: string;
    tone: "blue" | "yellow";
    sample?: boolean;
};

export const guestWalletStorageKey = "uang.wallets.v1";

export function readGuestWallets(): Wallet[] {
    const stored: Wallet[] = JSON.parse(localStorage.getItem(guestWalletStorageKey) ?? "[]");
    if (!Array.isArray(stored)) throw new TypeError("Data dompet harus berupa daftar.");
    return stored.filter((wallet) => !wallet.sample);
}

// Wallet deletion and transfer writes must check both storage keys without another tab editing them in between.
export async function writeGuestLedger(write: () => void) {
    if (navigator.locks) await navigator.locks.request("saldoskop-guest-ledger", write);
    else write();
}
