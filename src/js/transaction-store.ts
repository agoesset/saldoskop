import { accountClient, accountStorageKey } from "./auth.ts";
import { readCloudRows } from "./cloud-rows.ts";
import type { Database } from "./database.types.ts";
import { readGuestWallets, writeGuestLedger } from "./guest-ledger.ts";

type Transaction = {
    id: string;
    date: string;
    note: string;
    amount: number;
    createdAt: number;
} & ({
    type: "income" | "expense";
    category: string;
    walletId?: string | null;
    destinationWalletId?: never;
} | {
    type: "transfer";
    category: "";
    walletId: string;
    destinationWalletId: string;
});

type TransactionRow = Database["public"]["Tables"]["transactions"]["Row"];
type TransferRow = Database["public"]["Tables"]["wallet_transfers"]["Row"];
const fields = "id,type,category,wallet_id,transaction_date,note,amount,created_at";
const transferFields = "id,from_wallet_id,to_wallet_id,transaction_date,note,amount,created_at";
const client = accountClient;
export const transactionStorageKey = accountStorageKey("uang.transactions.v1");
let synced: Transaction[] | undefined;

function fromRow(row: Pick<TransactionRow, "id" | "type" | "category" | "wallet_id" | "transaction_date" | "note" | "amount" | "created_at">): Transaction {
    return {
        id: row.id,
        type: row.type,
        category: row.category,
        walletId: row.wallet_id,
        date: row.transaction_date,
        note: row.note,
        amount: row.amount,
        createdAt: Date.parse(row.created_at),
    };
}

function fromTransfer(row: Omit<TransferRow, "user_id">): Transaction {
    return {
        id: row.id,
        type: "transfer",
        category: "",
        walletId: row.from_wallet_id,
        destinationWalletId: row.to_wallet_id,
        date: row.transaction_date,
        note: row.note,
        amount: row.amount,
        createdAt: Date.parse(row.created_at),
    };
}

if (client) {
    try {
        const [transactions, transfers] = await Promise.all([
            readCloudRows((from, to) => client.from("transactions").select(fields).order("id").range(from, to)
                .abortSignal(AbortSignal.timeout(10_000))),
            readCloudRows((from, to) => client.from("wallet_transfers").select(transferFields).order("id").range(from, to)
                .abortSignal(AbortSignal.timeout(10_000))),
        ]);
        synced = [...transactions.map(fromRow), ...transfers.map(fromTransfer)];
    } catch {
        console.warn("Transaksi akun gagal dimuat.");
    }
}

export function readTransactions(): Transaction[] {
    if (client) {
        if (!synced) throw new Error("Transaksi akun gagal dimuat.");
        return synced;
    }
    const records = JSON.parse(localStorage.getItem(transactionStorageKey) ?? "[]");
    if (!Array.isArray(records)) throw new TypeError("Data transaksi harus berupa daftar.");
    return records;
}

function existingRecord(latest: Transaction[], record: Transaction, editing: boolean) {
    const original = latest.find(({ id }) => id === record.id);
    if (editing && !original) throw new Error("Transaksi tidak ditemukan.");
    if (original && (original.type === "transfer") !== (record.type === "transfer")) {
        throw new Error("Jenis catatan tidak bisa diubah.");
    }
    return original;
}

export async function saveTransaction(record: Transaction, editing: boolean) {
    const transfer = record.type === "transfer";
    if (transfer && (!record.walletId || !record.destinationWalletId || record.walletId === record.destinationWalletId)) {
        throw new Error("Pilih dua dompet yang berbeda.");
    }
    if (client) {
        existingRecord(readTransactions(), record, editing);
        const saved = await saveCloudTransaction(client, record, editing);
        const latest = readTransactions();
        synced = latest.some(({ id }) => id === saved.id)
            ? latest.map((item) => item.id === saved.id ? saved : item)
            : [...latest, saved];
        return;
    }
    await writeGuestLedger(() => {
        const latest = readTransactions();
        const original = existingRecord(latest, record, editing);
        if (transfer) {
            const wallets = new Set(readGuestWallets().map(({ id }) => id));
            if (!wallets.has(record.walletId) || !wallets.has(record.destinationWalletId)) {
                throw new Error("Dompet sudah tidak tersedia.");
            }
        }
        const next = original ? latest.map((item) => item.id === record.id ? record : item) : [...latest, record];
        localStorage.setItem(transactionStorageKey, JSON.stringify(next));
    });
}

async function saveCloudTransaction(cloud: NonNullable<typeof client>, record: Transaction, editing: boolean) {
    const common = { transaction_date: record.date, note: record.note, amount: record.amount };
    if (record.type === "transfer") {
        const payload = { ...common, from_wallet_id: record.walletId, to_wallet_id: record.destinationWalletId };
        const request = editing
            ? cloud.from("wallet_transfers").update(payload).eq("id", record.id)
            : cloud.from("wallet_transfers").upsert({ ...payload, id: record.id });
        const { data, error } = await request.select(transferFields).single();
        if (error || !data) throw new Error(error?.message ?? "Transfer belum tersimpan.");
        return fromTransfer(data);
    }
    const payload = { ...common, type: record.type, category: record.category, wallet_id: record.walletId ?? null };
    const request = editing
        ? cloud.from("transactions").update(payload).eq("id", record.id)
        : cloud.from("transactions").insert({ ...payload, id: record.id });
    const { data, error } = await request.select(fields).single();
    if (error || !data) throw new Error(error?.message ?? "Transaksi belum tersimpan.");
    return fromRow(data);
}

export async function deleteTransaction(id: string) {
    if (client) {
        const table = readTransactions().find((record) => record.id === id)?.type === "transfer" ? "wallet_transfers" : "transactions";
        const { data, error } = await client.from(table).delete().eq("id", id).select("id").single();
        if (error || !data) throw new Error(error?.message ?? "Transaksi belum dihapus.");
        synced = readTransactions().filter((item) => item.id !== data.id);
        return;
    }
    await writeGuestLedger(() => {
        const records = readTransactions();
        localStorage.setItem(transactionStorageKey, JSON.stringify(records.filter((item) => item.id !== id)));
    });
}
