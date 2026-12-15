import { accountClient, accountStorageKey } from "./auth.ts";
import { readCloudRows } from "./cloud-rows.ts";
import { readTransactions } from "./transaction-store.ts";
import { guestWalletStorageKey, readGuestWallets, writeGuestLedger, type Wallet } from "./guest-ledger.ts";

const client = accountClient;
export const walletStorageKey = accountStorageKey(guestWalletStorageKey);
const sampleWalletNames = new Map([
    ["contoh-bca", "BCA Solitaire"],
    ["contoh-amex", "Amex Platinum"],
]);
type WalletBalance = Wallet & { startingBalance: number };
let synced: WalletBalance[] | undefined;

export class WalletHasTransfersError extends Error {}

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
            startingBalance: wallet.opening_balance,
            balance: balances.get(wallet.id) ?? wallet.opening_balance,
        }));
    } catch {
        console.warn("Dompet akun gagal dimuat.");
    }
}

export function readWallets(): WalletBalance[] {
    if (client) {
        if (!synced) throw new Error("Dompet akun gagal dimuat.");
        return synced;
    }
    const wallets = readGuestWallets();
    if (!wallets.length) return [];
    const withOpeningBalance = new Set(wallets.filter((wallet) => wallet.openingBalance !== undefined).map(({ id }) => id));
    const movements = new Map<string, number>();
    for (const record of readTransactions()) {
        if (!record.walletId) continue;
        if (record.type === "transfer" || withOpeningBalance.has(record.walletId)) {
            const contribution = record.type === "income" ? record.amount : -record.amount;
            movements.set(record.walletId, (movements.get(record.walletId) ?? 0) + contribution);
        }
        if (record.type === "transfer" && record.destinationWalletId) {
            const id = record.destinationWalletId;
            movements.set(id, (movements.get(id) ?? 0) + record.amount);
        }
    }
    return wallets.map((wallet) => {
        const startingBalance = wallet.openingBalance ?? wallet.balance;
        return { ...wallet, startingBalance, balance: startingBalance + (movements.get(wallet.id) ?? 0) };
    });
}

export function walletReferenceName(id: string, names: ReadonlyMap<string, string>) {
    const sampleName = sampleWalletNames.get(id);
    return names.get(id) ?? (sampleName ? `${sampleName} (Dompet contoh)` : "Dompet tidak tersedia");
}

export async function saveWallet(wallet: Wallet, editing: boolean) {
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
    await writeGuestLedger(() => {
        const latest = readGuestWallets();
        const original = latest.find((item) => item.id === wallet.id);
        if (editing && !original) throw new Error("Dompet ini sudah tidak tersedia.");
        const saved = !editing || original?.openingBalance !== undefined ? { ...wallet, openingBalance: wallet.balance } : wallet;
        const next = editing ? latest.map((item) => item.id === wallet.id ? saved : item) : [saved, ...latest];
        localStorage.setItem(walletStorageKey, JSON.stringify(next));
    });
}

export async function deleteWallet(id: string) {
    if (client) {
        const { data, error } = await client.from("wallets").delete().eq("id", id).select("id").single();
        if (error?.code === "23503") throw new WalletHasTransfersError();
        if (error || !data) throw new Error(error?.message ?? "Dompet belum dihapus.");
        if (synced) synced = synced.filter((wallet) => wallet.id !== data.id);
        return;
    }
    await writeGuestLedger(() => {
        if (readTransactions().some((record) => record.type === "transfer"
            && (record.walletId === id || record.destinationWalletId === id))) {
            throw new WalletHasTransfersError();
        }
        const latest = readGuestWallets();
        localStorage.setItem(walletStorageKey, JSON.stringify(latest.filter((wallet) => wallet.id !== id)));
    });
}
