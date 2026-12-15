import { localDate } from "./calendar.js";
import { transactionTypeLabels } from "./record-categories.js";
import { readCategoriesForDisplay } from "./category-store.ts";
import { readTransactions } from "./transaction-store.ts";
import { readWallets, walletReferenceName } from "./wallet-store.ts";
import writeXlsxFile from "write-excel-file/browser";

const integerFormat = "#,##0;[Red]-#,##0";

function text(value) {
    return { value: String(value ?? ""), type: String };
}

function amount(value) {
    // Excel stores up to 15 significant digits in a numeric cell.
    if (Math.abs(value) >= 1e15) return text(value);
    return { value, type: Number, format: integerFormat };
}

function date(value) {
    if (value < "1900-01-01") return text(value);
    return { value: new Date(`${value}T00:00:00.000Z`), type: Date, format: "dd/mm/yyyy" };
}

function header(names) {
    return names.map((name) => ({ ...text(name), fontWeight: "bold", color: "#ffffff", backgroundColor: "#2147a0" }));
}

export async function exportExcel(filteredRecords) {
    const records = filteredRecords ?? readTransactions();
    const wallets = readWallets();
    const categories = readCategoriesForDisplay();
    const walletNames = new Map(wallets.map(({ id, name }) => [id, name]));
    const referencedWallets = new Set(records.flatMap(({ walletId, destinationWalletId }) => [walletId, destinationWalletId]));
    const transactionRows = records.toSorted((left, right) => right.date.localeCompare(left.date)).map((record) => [
        date(record.date),
        text(transactionTypeLabels[record.type]),
        text(categories.get(record.category)?.name ?? record.category),
        text(record.walletId ? walletReferenceName(record.walletId, walletNames) : ""),
        text(record.note),
        amount(record.amount),
        text(record.destinationWalletId ? walletReferenceName(record.destinationWalletId, walletNames) : ""),
    ]);
    const includedWallets = filteredRecords ? wallets.filter(({ id }) => referencedWallets.has(id)) : wallets;
    const walletRows = includedWallets.map((wallet) => [text(wallet.name), text(wallet.owner), amount(wallet.balance)]);
    const sheets = [
        {
            sheet: "Transaksi",
            stickyRowsCount: 1,
            columns: [15, 17, 21, 23, 46, 19, 23].map((width) => ({ width })),
            data: [header(["Tanggal", "Jenis", "Kategori", "Dompet", "Catatan", "Nominal (Rp)", "Dompet tujuan"]), ...transactionRows],
        },
        {
            sheet: "Dompet",
            stickyRowsCount: 1,
            columns: [24, 24, 25].map((width) => ({ width })),
            data: [header(["Nama dompet", "Pemilik", "Saldo saat ekspor (Rp)"]), ...walletRows],
        },
    ];
    const scope = filteredRecords ? "hasil-filter" : "semua-data";
    await writeXlsxFile(sheets, { worker: false }).toFile(`saldoskop-${scope}-${localDate()}.xlsx`);
}
