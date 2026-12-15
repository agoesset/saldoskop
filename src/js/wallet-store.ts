import { accountClient, accountStorageKey } from "./auth.ts";
import { readCloudRows } from "./cloud-rows.ts";
import { readTransactions } from "./transaction-store.ts";

type Wallet = {
    id: string;
    name: string;
    balance: number;
    openingBalance?: number;
    owner: string;
    tone: "blue" | "yellow";
    sample?: boolean;
};

const client = accountClient;
export const walletStorageKey = accountStorageKey("uang.wallets.v1");
const sampleWalletNames = new Map([
    ["contoh-bca", "BCA Solitaire"],
    ["contoh-amex", "Amex Platinum"],
]);
let synced: Wallet[] | undefined;

if (client) {
    try {
        const [wallets, totals] = await Promise.all([
            readCloudRows((from, to) => client.from("wallets").select("id,name,owner_name,tone,opening_balance,created_at")
                .order("id").range(from, to).abortSignal(AbortSignal.timeout(10_000))),
            readCloudRows((from, to) => client.from("wallet_balances").select("wallet_id,balance")
                .order("wallet_id").range(from, to).abortSignal(AbortSignal.timeout(10_000))),
        ]);
        const balances = new Map(totals.map(({ wallet_id, balance }) => [wallet_id, balance]));
        synced = wallets.toSorted((a, b) => b.created_at.localeCompare(a.created_at)).map((wallet) => ({
            id: wallet.id,
            name: wallet.name,
            owner: wallet.owner_name,
            tone: wallet.tone,
            openingBalance: wallet.opening_balance,
            balance: balances.get(wallet.id) ?? wallet.opening_balance,
        }));
    } catch {
        console.warn("Dompet akun gagal dimuat.");
    }
}

export function readWallets(): Wallet[] {
    if (client) {
        if (!synced) throw new Error("Dompet akun gagal dimuat.");
        return synced;
    }
    const stored: Wallet[] = JSON.parse(localStorage.getItem(walletStorageKey) ?? "[]");
    if (!Array.isArray(stored)) throw new TypeError("Data dompet harus berupa daftar.");
    const wallets = stored.filter((wallet) => !wallet.sample);
    if (!wallets.some((wallet) => wallet.openingBalance !== undefined)) return wallets;
    const movements = new Map<string, number>();
    for (const record of readTransactions()) {
        if (!record.walletId) continue;
        const contribution = record.type === "income" ? record.amount : -record.amount;
        movements.set(record.walletId, (movements.get(record.walletId) ?? 0) + contribution);
    }
    return wallets.map((wallet) => wallet.openingBalance === undefined ? wallet : {
        ...wallet, balance: wallet.openingBalance + (movements.get(wallet.id) ?? 0),
    });
}

export function walletReferenceName(id: string, names: ReadonlyMap<string, string>) {
    const sampleName = sampleWalletNames.get(id);
    return names.get(id) ?? (sampleName ? `${sampleName} (Dompet contoh)` : "Dompet tidak tersedia");
}

export async function saveWallet(wallet: Wallet, editing: boolean) {
    const latest = readWallets();
    if (client) {
        const payload = {
            name: wallet.name, owner_name: wallet.owner, tone: wallet.tone, opening_balance: wallet.balance,
        };
        const request = editing
            ? client.from("wallets").update(payload).eq("id", wallet.id)
            : client.from("wallets").insert({ ...payload, id: wallet.id, opening_date: "0001-01-01" });
        const { data, error } = await request.select("id").single();
        if (error || !data) throw new Error(error?.message ?? "Dompet belum tersimpan.");
        return;
    }
    if (editing && !latest.some(({ id }) => id === wallet.id)) throw new Error("Dompet ini sudah tidak tersedia.");
    const original = latest.find((item) => item.id === wallet.id);
    const saved = !editing || original?.openingBalance !== undefined ? { ...wallet, openingBalance: wallet.balance } : wallet;
    const next = editing ? latest.map((item) => item.id === wallet.id ? saved : item) : [saved, ...latest];
    localStorage.setItem(walletStorageKey, JSON.stringify(next));
}

export async function deleteWallet(id: string) {
    const latest = readWallets();
    if (client) {
        const { data, error } = await client.from("wallets").delete().eq("id", id).select("id").single();
        if (error || !data) throw new Error(error?.message ?? "Dompet belum dihapus.");
        synced = latest.filter((wallet) => wallet.id !== data.id);
        return;
    }
    localStorage.setItem(walletStorageKey, JSON.stringify(latest.filter((wallet) => wallet.id !== id)));
}
