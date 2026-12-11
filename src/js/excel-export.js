import { localDate } from "./calendar.js";
import { categoryLabels } from "./record-categories.js";
import { readTransactions } from "./transaction-store.ts";
import { readWallets } from "./wallet-store.ts";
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

export async function exportExcel() {
    const records = readTransactions();
    const wallets = readWallets();
    const walletNames = new Map(wallets.map(({ id, name }) => [id, name]));
    const transactionRows = records.toSorted((left, right) => right.date.localeCompare(left.date)).map((record) => [
        date(record.date),
        text(record.type === "income" ? "Pemasukan" : "Pengeluaran"),
        text(categoryLabels[record.category] ?? record.category),
        text(walletNames.get(record.walletId) ?? (record.walletId ? "Dompet tidak tersedia" : "")),
        text(record.note),
        amount(record.amount),
    ]);
    const walletRows = wallets.map((wallet) => [
        text(wallet.name),
        text(wallet.owner),
        amount(wallet.balance),
        text(wallet.sample ? "Contoh" : "Tersimpan"),
    ]);
    const sheets = [
        {
            sheet: "Transaksi",
            stickyRowsCount: 1,
            columns: [15, 17, 21, 23, 46, 19].map((width) => ({ width })),
            data: [header(["Tanggal", "Jenis", "Kategori", "Dompet", "Catatan", "Nominal (Rp)"]), ...transactionRows],
        },
        {
            sheet: "Dompet",
            stickyRowsCount: 1,
            columns: [24, 24, 18, 16].map((width) => ({ width })),
            data: [header(["Nama dompet", "Pemilik", "Saldo (Rp)", "Status"]), ...walletRows],
        },
    ];
    await writeXlsxFile(sheets, { worker: false }).toFile(`saldoskop-${localDate()}.xlsx`);
}
