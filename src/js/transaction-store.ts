import { accountClient, accountStorageKey } from "./auth.ts";
import { readCloudRows } from "./cloud-rows.ts";
import type { Database } from "./database.types.ts";

type Transaction = {
    id: string;
    type: "income" | "expense";
    category: string;
    walletId?: string | null;
    date: string;
    note: string;
    amount: number;
    createdAt: number;
};

type TransactionRow = Database["public"]["Tables"]["transactions"]["Row"];
const fields = "id,type,category,wallet_id,transaction_date,note,amount,created_at";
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

if (client) {
    try {
        synced = (await readCloudRows((from, to) =>
            client.from("transactions").select(fields).order("id").range(from, to)
                .abortSignal(AbortSignal.timeout(10_000)))).map(fromRow);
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

export async function saveTransaction(record: Transaction, editing: boolean) {
    const latest = readTransactions();
    if (client) {
        const payload = {
            type: record.type, category: record.category, wallet_id: record.walletId ?? null,
            transaction_date: record.date, note: record.note, amount: record.amount,
        };
        const request = editing
            ? client.from("transactions").update(payload).eq("id", record.id)
            : client.from("transactions").insert({ ...payload, id: record.id });
        const { data, error } = await request.select(fields).single();
        if (error || !data) throw new Error(error?.message ?? "Transaksi belum tersimpan.");
        const saved = fromRow(data);
        synced = editing ? latest.map((item) => item.id === saved.id ? saved : item) : [...latest, saved];
        return;
    }
    if (editing && !latest.some(({ id }) => id === record.id)) throw new Error("Transaksi tidak ditemukan.");
    const next = editing ? latest.map((item) => item.id === record.id ? record : item) : [...latest, record];
    localStorage.setItem(transactionStorageKey, JSON.stringify(next));
}

export async function deleteTransaction(id: string) {
    const records = readTransactions();
    if (client) {
        const { data, error } = await client.from("transactions").delete().eq("id", id).select("id").single();
        if (error || !data) throw new Error(error?.message ?? "Transaksi belum dihapus.");
        synced = records.filter((item) => item.id !== data.id);
        return;
    }
    localStorage.setItem(transactionStorageKey, JSON.stringify(records.filter((item) => item.id !== id)));
}
