import { categoryIconUrl, transactionTypeLabels as typeLabels } from "./record-categories.js";
import { categoryStorageKey, readCategories, readCategoriesForDisplay } from "./category-store.ts";
import { attachCalendar, formatCalendarValue as formatDate, localDate, shiftCalendarMonth } from "./calendar.js";
import { attachDropdown } from "./dropdown.js";
import { readWallets, walletReferenceName, walletStorageKey } from "./wallet-store.ts";
import { readTransactions, saveTransaction, deleteTransaction } from "./transaction-store.ts";
import { user } from "./auth.ts";
import { bindExcelExport } from "./excel-export-controls.js";
import "./navigation.js";

const currency = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
const digitsFormat = new Intl.NumberFormat("id-ID");
const compactMoney = new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 });
const params = new URLSearchParams(location.search);
const recordId = params.get("id");
let categories = readCategoriesForDisplay();

function readRecords() {
    try {
        return readTransactions();
    } catch {
        console.warn("Penyimpanan transaksi lokal tidak dapat dibaca.");
        return [];
    }
}

function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
}

function categoryName(id) {
    return categories.get(id)?.name ?? id;
}

function categoryOption(id, historical = false) {
    return {
        value: id,
        label: categoryName(id) + (historical && categories.get(id)?.archived ? " (dihapus)" : ""),
        icon: categoryIconUrl(categories.get(id)?.icon),
    };
}

function availableWallets() {
    try {
        return readWallets();
    } catch {
        return [];
    }
}

function walletNameIndex() {
    return new Map(availableWallets().map(({ id, name }) => [id, name]));
}

function transactionWalletName(record, names) {
    return record.walletId ? walletReferenceName(record.walletId, names) : "";
}

function walletRoute(record, names) {
    const source = transactionWalletName(record, names);
    return record.type === "transfer"
        ? `${source} → ${walletReferenceName(record.destinationWalletId, names)}`
        : source;
}

function recordUrl(page, record, { type = "all", category = "", from = "", week = "", month = "" } = {}) {
    const query = new URLSearchParams({ id: record.id });
    if (type !== "all") query.set("type", type);
    if (category) query.set("category", category);
    if (from === "home") query.set("from", from);
    if (week) query.set("week", week);
    if (month) query.set("month", month);
    return `/${page}?${query}`;
}

function recordContext() {
    const type = params.get("type");
    return {
        type: Object.hasOwn(typeLabels, type) ? type : "all",
        category: params.get("category") ?? "",
        from: params.get("from") === "home" ? "home" : "",
        week: /^[1-5]$/.test(params.get("week") ?? "") ? params.get("week") : "",
        month: /^(?!0000)\d{4}-(0[1-9]|1[0-2])$/.test(params.get("month") ?? "") ? params.get("month") : "",
    };
}

function historyUrl(month, type = "all", category = "", report = false, week = "") {
    const query = new URLSearchParams({ month });
    if (type !== "all") query.set("type", type);
    if (category) query.set("category", category);
    if (week) query.set("week", week);
    return `${report ? "/reports" : "/transactions"}?${query}`;
}

function newestFirst(items) {
    return items.toSorted((left, right) => right.date.localeCompare(left.date) || right.createdAt - left.createdAt);
}

function recordRow(record, context, walletNames) {
    const row = element("a", undefined, "record-row");
    row.href = recordUrl("transactions/detail", record, context);
    const icon = element("img", undefined, "record-icon");
    const transfer = record.type === "transfer";
    icon.src = categoryIconUrl(transfer ? "cards-white.svg" : categories.get(record.category)?.icon);
    icon.alt = "";
    const identity = element("div");
    const label = transfer ? typeLabels.transfer : categoryName(record.category);
    const metadata = [label, walletRoute(record, walletNames), formatDate(record.date)];
    identity.append(
        element("strong", record.note || label),
        element("span", metadata.filter(Boolean).join(" · "), "record-meta"),
    );
    const positive = record.type === "income";
    const sign = transfer ? "" : positive ? "+" : "−";
    row.append(icon, identity, element("strong", sign + currency.format(record.amount),
        transfer ? "" : positive ? "text-uang-green" : "record-expense"));
    return row;
}

function renderHome(list) {
    const now = new Date();
    const today = localDate(now);
    now.setDate(now.getDate() - 29);
    const start = localDate(now);
    let entries;
    const error = document.querySelector("#home-load-error");
    try {
        entries = readTransactions();
        error.hidden = true;
    } catch {
        error.hidden = false;
        list.replaceChildren();
        document.querySelector("#NoLatestRecords").hidden = true;
        ["#home-income", "#home-expense", "#home-net"].forEach((field) => {
            document.querySelector(field).textContent = "—";
        });
        return;
    }
    const totals = { income: 0, expense: 0 };
    entries.forEach((entry) => {
        if (entry.type !== "transfer" && entry.date >= start && entry.date <= today) totals[entry.type] += entry.amount;
    });
    document.querySelector("#home-income").textContent = currency.format(totals.income);
    document.querySelector("#home-expense").textContent = currency.format(totals.expense);
    document.querySelector("#home-net").textContent = currency.format(totals.income - totals.expense);
    const walletNames = walletNameIndex();
    list.replaceChildren(...newestFirst(entries).slice(0, 5).map((record) => recordRow(record, { from: "home" }, walletNames)));
    document.querySelector("#NoLatestRecords").hidden = entries.length > 0;
}

function emptyState(title, description, action, mascot) {
    const panel = element("div", undefined, "money-empty");
    const icon = element("img", undefined, mascot ? "money-empty-mascot" : "");
    icon.src = mascot
        ? `/assets/images/illustrations/${mascot}.webp`
        : "/assets/images/icons/note-favorite-white.svg";
    icon.alt = "";
    const content = element("div");
    content.append(element("h3", title), element("p", description), action);
    panel.append(icon, content);
    return panel;
}

function initHistory() {
    const reportView = location.pathname === "/reports" || params.get("view") === "report";
    const search = document.querySelector("#search");
    const clearSearch = document.querySelector("#clear-search");
    const typeTrigger = document.querySelector("#type-filter");
    const categoryTrigger = document.querySelector("#category-filter");
    const list = document.querySelector("#activity");
    const historyLink = document.querySelector("#history-link");
    const reportLink = document.querySelector("#report-link");
    const addLink = document.querySelector("#history-add");
    const navAddLink = document.querySelector('.money-nav [data-destination="add"]');
    const notice = document.querySelector("#notice");
    const setExportSelection = bindExcelExport(document.querySelector("#transaction-export"));
    document.title = `Saldoskop - ${reportView ? "Laporan" : "Riwayat"}`;
    const requestedMonth = params.get("month") ?? "";
    const requestedType = params.get("type");
    const searchKey = "uang.history.search";
    if (!reportView && !["report", "transfer"].includes(params.get("from"))) {
        try { search.value = sessionStorage.getItem(searchKey) ?? ""; } catch { /* Search still works without storage. */ }
    }
    let week = recordContext().week;
    let previousMonth;
    const typeOptions = Object.entries(typeLabels).map(([value, label]) => ({ value, label }));
    const allowedTypes = reportView ? typeOptions.filter(({ value }) => value !== "transfer") : typeOptions;
    const defaultType = reportView ? "expense" : "all";
    const type = attachDropdown(typeTrigger, {
        label: "Jenis transaksi",
        options: reportView ? allowedTypes : [{ value: "all", label: "Semua jenis" }, ...allowedTypes],
        value: allowedTypes.some(({ value }) => value === requestedType) ? requestedType : defaultType,
        onSelect: () => {
            if (!reportView) refreshCategories();
            render();
        },
    });
    const category = attachDropdown(categoryTrigger, { label: "Kategori", onSelect: render });

    const month = attachCalendar(document.querySelector("#month"), {
        value: /^(?!0000)\d{4}-(0[1-9]|1[0-2])$/.test(requestedMonth) ? requestedMonth : localDate().slice(0, 7),
        mode: "month",
        onSelect: render,
    });
    (reportView ? reportLink : historyLink).setAttribute("aria-current", "page");
    if (reportView) {
        document.querySelector(".money-history").classList.add("money-report-view");
        document.querySelector("#transactions-title").textContent = "Laporan";
        search.closest(".record-search").hidden = true;
        categoryTrigger.hidden = true;
        typeTrigger.classList.add("record-control-full");
    } else {
        refreshCategories(params.get("category") ?? "");
    }

    function refreshCategories(value = category.value) {
        categoryTrigger.hidden = type.value === "transfer";
        typeTrigger.classList.toggle("record-control-full", categoryTrigger.hidden);
        const matches = (categoryType) => type.value === "all" || categoryType === type.value;
        const ids = new Set([...categories.values()]
            .filter((item) => !item.archived && matches(item.type)).map(({ id }) => id));
        for (const record of readRecords()) {
            if (record.category && matches(record.type)) ids.add(record.category);
        }
        category.setOptions([{ value: "", label: "Semua kategori" }, ...[...ids].map((id) => categoryOption(id, true))], value);
    }

    function render() {
        if (previousMonth && previousMonth !== month.value) week = "";
        const lastDay = lastDayOfMonth(month.value);
        if (Number(week) > Math.ceil(lastDay / 7)) week = "";
        previousMonth = month.value;
        const current = historyUrl(month.value, type.value, category.value, reportView, week);
        if (location.href !== new URL(current, location.href).href) history.replaceState(null, "", current);
        historyLink.href = historyUrl(month.value, type.value, category.value, false, week);
        reportLink.href = historyUrl(month.value, type.value === "transfer" ? "expense" : type.value, "", true, week);
        const addParams = new URLSearchParams({ return: reportView ? "report" : "history", month: month.value, type: type.value });
        if (category.value) addParams.set("category", category.value);
        if (week) addParams.set("week", week);
        addLink.href = `/transactions/new?${addParams}`;
        navAddLink.href = addLink.href;
        clearSearch.hidden = !search.value;
        list.replaceChildren();
        let items;
        try {
            items = readTransactions().filter((record) => record.date.startsWith(month.value)
                && (type.value === "all" || record.type === type.value));
        } catch {
            setExportSelection(undefined);
            document.querySelector("#weekly-report").hidden = true;
            const retry = element("button", "Muat ulang", "money-text-link");
            retry.type = "button";
            retry.addEventListener("click", () => location.reload());
            list.append(emptyState("Transaksi gagal dimuat", "Periksa koneksi dan coba lagi.", retry));
            return;
        }
        const periodItems = week ? items.filter((record) => recordWeek(record) === Number(week)) : items;
        if (reportView) {
            setExportSelection(periodItems);
            renderReport(items, periodItems, month.value, type.value, list, week, lastDay, (selected) => {
                const focusWeek = selected || week;
                week = selected;
                render();
                document.querySelector(`#report-week-${focusWeek}`)?.focus({ preventScroll: true });
            });
            return;
        }

        const query = search.value.trim().toLocaleLowerCase("id-ID");
        try { sessionStorage.setItem(searchKey, search.value); } catch { /* Search still works without storage. */ }
        const walletNames = walletNameIndex();
        const amountQuery = /^(?:rp\s*)?(?:\d+|\d{1,3}(?:\.\d{3})+)$/.test(query)
            ? query.replace(/\D/g, "")
            : "";
        const visible = periodItems.filter((record) => (!category.value || record.category === category.value)
            && (`${categoryName(record.category) || typeLabels[record.type]} ${record.note} ${record.amount} ${walletRoute(record, walletNames)}`
                .toLocaleLowerCase("id-ID").includes(query)
                || (amountQuery && String(record.amount).includes(amountQuery))));
        setExportSelection(visible);
        const clearWeek = document.querySelector("#clear-week");
        clearWeek.hidden = !week;
        if (week) clearWeek.textContent = `Minggu ${week} ×`;
        notice.textContent = `${visible.length} transaksi ditemukan`;
        if (visible.length) {
            let day;
            let group;
            newestFirst(visible).forEach((record) => {
                if (day !== record.date) {
                    day = record.date;
                    group = element("section", undefined, "record-group");
                    group.append(element("h2", formatDate(day)));
                    list.append(group);
                }
                group.append(recordRow(record, { type: type.value, category: category.value, week, month: month.value }, walletNames));
            });
        } else if (query || type.value !== "all" || category.value || week) {
            const reset = element("button", "Hapus filter", "money-text-link");
            reset.type = "button";
            reset.addEventListener("click", () => {
                search.value = "";
                week = "";
                type.value = "all";
                refreshCategories("");
                render();
                search.focus();
            });
            list.append(emptyState("Tidak ada hasil", "Coba kata kunci atau kategori lain.", reset));
        } else {
            const add = element("a", "Catat transaksi", "money-text-link");
            add.href = addLink.href;
            list.append(emptyState("Belum ada transaksi bulan ini", "Transaksi yang disimpan akan muncul di sini.", add, "saldoskop-teleskop"));
        }
    }

    function shiftMonth(offset) {
        month.value = shiftCalendarMonth(month.value, offset);
        render();
    }

    document.querySelector("#previous-month").addEventListener("click", () => shiftMonth(-1));
    document.querySelector("#clear-week").addEventListener("click", () => {
        week = "";
        render();
        search.focus();
    });
    document.querySelector("#next-month").addEventListener("click", () => shiftMonth(1));
    document.querySelector("#current-month").addEventListener("click", () => {
        month.value = localDate().slice(0, 7);
        render();
    });
    search.addEventListener("input", render);
    clearSearch.addEventListener("click", () => {
        search.value = "";
        render();
        search.focus();
    });
    function refreshHistory() {
        if (!reportView) refreshCategories();
        render();
    }
    window.addEventListener("storage", refreshHistory);
    window.addEventListener("pageshow", (event) => {
        if (event.persisted) refreshHistory();
    });
    render();
}

function renderReport(items, visible, month, type, activity, week, lastDay, selectWeek) {
    const sum = items.reduce((total, record) => total + record.amount, 0);
    const monthLabel = formatDate(month);
    const weekLabel = week ? `${weekRange(Number(week), lastDay)} ${monthLabel}` : "";
    const visibleSum = week ? visible.reduce((total, record) => total + record.amount, 0) : sum;
    const periodLabel = month === localDate().slice(0, 7) ? "bulan ini" : monthLabel;
    document.querySelector("#weekly-title").textContent = `Total ${periodLabel}`;
    document.querySelector("#report-total").textContent = currency.format(sum);
    document.querySelector("#report-selection").hidden = !week;
    document.querySelector("#report-selection-title").textContent = week ? `Total ${weekLabel}` : "";
    document.querySelector("#report-selection-total").textContent = currency.format(visibleSum);
    document.querySelector("#weekly-report").hidden = false;
    renderWeeklyReport(items, monthLabel, week, lastDay, selectWeek);
    if (!items.length) {
        const add = element("a", "Catat transaksi", "money-text-link");
        add.href = document.querySelector("#history-add").href;
        activity.append(emptyState("Belum ada data untuk laporan", "Catat transaksi untuk melihat rincian per kategori.", add, "saldoskop-laporan"));
        return;
    }
    if (!visible.length) {
        activity.append(element("p", "Belum ada transaksi pada minggu ini.", "record-meta"));
        return;
    }
    activity.append(element("h2", "Rincian per kategori", "report-category-title"));
    const subtotal = new Map();
    visible.forEach((record) => subtotal.set(record.category, (subtotal.get(record.category) ?? 0) + record.amount));
    const order = new Set([...categories.keys(), ...subtotal.keys()]);
    const ranked = [...order].filter((id) => subtotal.has(id))
        .map((id) => [id, subtotal.get(id)]).sort(([, left], [, right]) => right - left);

    ranked.forEach(([id, total]) => {
        const share = total / visibleSum * 100;
        const link = element("a", undefined, "report-row");
        link.href = `${historyUrl(month, type, id, false, week)}&from=report`;
        const progress = element("progress");
        progress.max = 100;
        progress.value = share;
        const name = categoryName(id);
        progress.setAttribute("aria-label", `Persentase ${name}`);
        link.append(
            element("strong", name),
            element("strong", currency.format(total)),
            element("span", `${Math.round(share)}% dari total ${weekLabel || periodLabel}`, "report-share"),
            progress
        );
        activity.append(link);
    });
}

function recordWeek(record) {
    return Math.ceil(Number(record.date.slice(-2)) / 7);
}

function lastDayOfMonth(month) {
    const [year, monthNumber] = month.split("-").map(Number);
    const lastDate = new Date(0);
    lastDate.setUTCFullYear(year, monthNumber, 0);
    return lastDate.getUTCDate();
}

function weekRange(week, lastDay) {
    return `${(week - 1) * 7 + 1}–${Math.min(week * 7, lastDay)}`;
}

function renderWeeklyReport(items, monthLabel, week, lastDay, selectWeek) {
    const bars = document.querySelector("#weekly-bars");
    const chart = document.querySelector("#report-chart");
    const axis = document.querySelector("#report-axis");
    const caption = document.querySelector("#report-chart-caption");
    const reset = document.querySelector("#report-week-all");
    chart.hidden = !items.length;
    reset.hidden = !week || !items.length;
    reset.onclick = () => selectWeek("");
    if (!items.length) {
        bars.replaceChildren();
        caption.textContent = "";
        return;
    }
    const totals = Array(Math.ceil(lastDay / 7)).fill(0);
    items.forEach((record) => {
        totals[recordWeek(record) - 1] += record.amount;
    });
    const target = Math.max(...totals) / 3;
    const magnitude = 10 ** Math.floor(Math.log10(target));
    const step = Math.max(1, [1, 2, 2.5, 5, 10].find((factor) => factor * magnitude >= target) * magnitude);
    axis.replaceChildren(...[3, 2, 1, 0].map((index) => element("span", `Rp ${compactMoney.format(index * step)}`)));
    bars.style.gridTemplateColumns = `repeat(${totals.length}, minmax(0, 1fr))`;
    bars.toggleAttribute("data-week-selected", Boolean(week));
    const rows = totals.map((total, index) => {
        const key = String(index + 1);
        const range = weekRange(index + 1, lastDay);
        const row = element("li");
        const button = element("button", undefined, "report-chart-column");
        button.id = `report-week-${key}`;
        button.type = "button";
        button.setAttribute("aria-label", `Tanggal ${range} ${monthLabel}, ${currency.format(total)}`);
        button.setAttribute("aria-pressed", String(key === week));
        button.title = currency.format(total);
        button.addEventListener("click", () => selectWeek(key === week ? "" : key));
        const track = element("span", undefined, "report-chart-track");
        const bar = element("span", undefined, "report-chart-bar");
        bar.style.height = `${total / (step * 3) * 100}%`;
        bar.toggleAttribute("data-empty", total === 0);
        track.append(bar);
        button.append(track, element("span", range, "report-chart-label"));
        row.append(button);
        return row;
    });
    bars.replaceChildren(...rows);
    caption.classList.toggle("sr-only", Boolean(week));
    caption.textContent = week
        ? `Tanggal ${weekRange(Number(week), lastDay)} ${monthLabel}, ${currency.format(totals[Number(week) - 1])}`
        : "Pilih batang untuk melihat rincian minggu.";
}


function initEntry(form) {
    const formError = document.querySelector("#form-error");
    const amountError = document.querySelector("#amount-error");
    const calculation = document.querySelector("#calculation");
    const counterDigits = document.querySelector("#counter-digits");
    const counterAnnouncement = document.querySelector("#counter-announcement");
    const quickCategories = document.querySelector("#quick-categories");
    const dateShortcut = document.querySelector("#entry-date-shortcut");
    const categoryTrigger = document.querySelector("#entry-category");
    const categoryError = document.querySelector("#category-error");
    const categoryHelp = document.querySelector("#entry-category-help");
    const walletHelp = document.querySelector("#entry-wallet-help");
    const regularFields = document.querySelector("#entry-regular-fields");
    const transferFields = document.querySelector("#entry-transfer-fields");
    const transferFrom = document.querySelector("#transfer-from");
    const transferTo = document.querySelector("#transfer-to");
    const transferHelp = document.querySelector("#transfer-help");
    const transferError = document.querySelector("#transfer-error");
    const typePicker = form.querySelector(".entry-type");
    const { amount, note } = form.elements;
    const editing = recordId ? readRecords().find((record) => record.id === recordId) : undefined;
    const editingId = editing?.id;
    const from = params.get("return");
    const backToHistory = from === "history" || from === "report";
    const originMonth = params.get("month") ?? localDate().slice(0, 7);
    const context = recordContext();
    const reportView = from === "report" || params.get("view") === "report";
    const destination = backToHistory
        ? historyUrl(originMonth, context.type, context.category, reportView, context.week)
        : from === "wallets" ? "/wallets" : "/home";
    const counterCells = new Map();
    let operands = [];
    let pending = false;
    let activeCategoryOptions = [];
    let newTransferId;
    const submit = form.querySelector('button[type="submit"]');

    const back = document.querySelector("#entry-back");
    back.href = editing
        ? recordUrl("transactions/detail", editing, context)
        : destination;
    if (recordId && !editing) {
        formError.textContent = "Transaksi tidak ditemukan di browser ini.";
        formError.hidden = false;
        form.querySelector('button[type="submit"]').disabled = true;
        form.inert = false;
        return;
    }

    if (editing?.type === "transfer") typePicker.hidden = true;
    else if (editing) typePicker.querySelector('input[value="transfer"]').closest("label").hidden = true;
    const inOriginMonth = backToHistory && /^(?!0000)\d{4}-(0[1-9]|1[0-2])$/.test(originMonth);
    const date = attachCalendar(document.querySelector("#entry-date"), {
        value: editing?.date ?? (inOriginMonth && !localDate().startsWith(originMonth) ? `${originMonth}-01` : localDate()),
        onSelect: updateDateShortcut,
    });
    form.elements.type.value = editing?.type ?? (context.type === "all" ? "expense" : context.type);
    const category = attachDropdown(categoryTrigger, {
        label: "Kategori transaksi",
        placeholder: "Pilih kategori",
        required: true,
        onSelect: () => {
            showCategoryError(false);
            renderQuickCategories();
        },
    });
    const wallet = attachDropdown(document.querySelector("#entry-wallet"), { label: "Dompet / Sumber dana", placeholder: "Tanpa dompet" });
    refreshWallets(editing?.type !== "transfer" ? editing?.walletId ?? "" : "",
        editing?.type === "transfer" ? editing.walletId : "", editing?.destinationWalletId ?? "");
    refreshEntryCategories(editing?.category ?? context.category);
    updateEntryType();
    amount.value = editing?.amount ?? "";
    updateDateShortcut();
    note.value = editing?.note ?? "";
    counterDigits.replaceChildren();
    updateCalculation();
    const draftState = () => JSON.stringify([
        form.elements.type.value, amount.value, category.value, wallet.value,
        transferFrom.value, transferTo.value, date.value, note.value, operands,
    ]);
    const initialDraft = draftState();
    const discardDialog = document.querySelector("#discard-entry-dialog");
    back.addEventListener("click", (event) => {
        if (draftState() === initialDraft) return;
        event.preventDefault();
        discardDialog.showModal();
    });
    document.querySelector("#keep-entry").addEventListener("click", () => discardDialog.close());
    document.querySelector("#discard-entry").addEventListener("click", () => { location.href = back.href; });

    function refreshWallets(selected = wallet.value, source = transferFrom.value, target = transferTo.value) {
        const wallets = availableWallets();
        const names = new Map(wallets.map(({ id, name }) => [id, name]));
        const options = wallets.map(({ id, name }) => ({
            value: id,
            label: name,
            icon: "/assets/images/icons/cards-white.svg",
        }));
        transferFrom.replaceChildren(new Option("Pilih dompet asal", ""), ...wallets.map(({ name, id }) => new Option(name, id)));
        transferTo.replaceChildren(new Option("Pilih dompet tujuan", ""), ...wallets.map(({ name, id }) => new Option(name, id)));
        transferFrom.value = names.has(source) ? source : "";
        transferTo.value = names.has(target) ? target : "";
        transferHelp.hidden = wallets.length >= 2;
        // A legacy wallet reference may stay on its original transaction.
        if (editing?.walletId && editing.type !== "transfer" && !names.has(editing.walletId)) {
            options.push({ value: editing.walletId, label: walletReferenceName(editing.walletId, names) });
        }
        wallet.setOptions([{ value: "", label: "Tanpa dompet" }, ...options], selected);
        walletHelp.hidden = wallets.length > 0;
        updateTransferControls();
    }

    function updateTransferControls() {
        const transfer = form.elements.type.value === "transfer";
        const missingWallets = !transferHelp.hidden;
        transferFrom.disabled = transferTo.disabled = !transfer || missingWallets;
        submit.disabled = pending || (transfer && missingWallets);
    }

    function updateEntryType() {
        const transfer = form.elements.type.value === "transfer";
        regularFields.hidden = transfer;
        transferFields.hidden = !transfer;
        const title = `${editing ? "Edit" : "Tambah"} ${transfer ? "transfer" : "transaksi"}`;
        document.querySelector("#entry-title").textContent = title;
        document.title = `Saldoskop - ${title}`;
        submit.textContent = transfer ? "Simpan transfer" : "Simpan transaksi";
        if (!transfer) renderQuickCategories();
        updateTransferControls();
    }

    function showTransferError(message = "", field) {
        transferError.textContent = message;
        transferError.hidden = !message;
        transferFrom.removeAttribute("aria-invalid");
        transferTo.removeAttribute("aria-invalid");
        if (field) {
            field.setAttribute("aria-invalid", "true");
            field.focus();
        }
    }

    function refreshEntryCategories(selected = category.value) {
        const type = form.elements.type.value;
        let message = "";
        activeCategoryOptions = [];
        if (type !== "transfer") {
            try {
                categories = readCategories();
                activeCategoryOptions = [...categories.values()]
                    .filter((item) => item.type === type && !item.archived).map(({ id }) => categoryOption(id));
                const original = editing?.type === type ? editing.category : "";
                const options = original && !activeCategoryOptions.some(({ value }) => value === original)
                    ? [...activeCategoryOptions, categoryOption(original, true)] : activeCategoryOptions;
                category.setOptions(options, selected);
                if (!options.length) message = "Belum ada kategori untuk jenis transaksi ini.";
            } catch {
                category.setOptions([]);
                message = "Kategori gagal dimuat.";
            }
        } else {
            category.setOptions([]);
        }
        categoryHelp.querySelector("span").textContent = message;
        categoryHelp.hidden = !message;
    }

    function renderQuickCategories() {
        const recent = readRecords().filter((record) => record.type === form.elements.type.value)
            .sort((left, right) => right.createdAt - left.createdAt)
            .map((record) => record.category);
        const available = new Map(activeCategoryOptions.map((option) => [option.value, option]));
        const ids = [...new Set([category.value, ...recent, ...available.keys()])].filter((id) => available.has(id));
        const buttons = ids.slice(0, 4).map((id) => {
            const choice = available.get(id);
            const button = element("button");
            const icon = element("img");
            icon.src = choice.icon;
            icon.alt = "";
            button.append(icon, element("span", choice.label));
            button.type = "button";
            button.dataset.category = id;
            button.setAttribute("aria-pressed", String(category.value === id));
            return button;
        });
        quickCategories.replaceChildren(...buttons);
    }

    function shortcutDate(offset) {
        const value = new Date();
        value.setDate(value.getDate() + offset);
        return localDate(value);
    }

    function updateDateShortcut() {
        dateShortcut.dataset.offset = date.value === shortcutDate(0) ? "-1" : "0";
        dateShortcut.textContent = dateShortcut.dataset.offset === "-1" ? "Kemarin?" : "Hari ini?";
    }

    function renderCounter(value) {
        const formatted = Number.isSafeInteger(value) ? digitsFormat.format(value).replace("-", "−") : "—";
        const accessibleText = formatted === "—" ? "Hasil tidak valid" : `Nominal Rp ${formatted}`;
        if (counterAnnouncement.textContent !== accessibleText) counterAnnouncement.textContent = accessibleText;
        counterDigits.classList.toggle("counter-wide", formatted.length > 11);

        // Use positions from the right so the same reels keep rolling when a digit is added.
        let place = 0;
        const cells = [...formatted].reverse().map((character) => {
            const numeric = /^[0-9]$/.test(character);
            const key = numeric ? `digit-${place++}` : `separator-${place}-${character}`;
            if (!counterCells.has(key)) {
                const cell = element("span", numeric ? undefined : character, numeric ? "counter-digit" : "counter-separator");
                if (numeric) {
                    const reel = element("span", undefined, "counter-reel");
                    for (let digit = 0; digit < 10; digit++) reel.append(element("span", String(digit)));
                    cell.append(reel);
                }
                counterCells.set(key, cell);
            }
            const cell = counterCells.get(key);
            if (numeric) cell.firstElementChild.style.setProperty("--digit", character);
            return cell;
        }).reverse();

        const visible = new Set(cells);
        [...counterDigits.children].forEach((cell) => {
            if (!visible.has(cell)) cell.remove();
        });
        cells.forEach((cell, index) => {
            if (counterDigits.children[index] !== cell) counterDigits.insertBefore(cell, counterDigits.children[index] ?? null);
        });
    }

    function showAmountError(message) {
        amountError.textContent = message;
        amountError.hidden = !message;
        if (message) amount.setAttribute("aria-invalid", "true");
        else amount.removeAttribute("aria-invalid");
    }

    function showCategoryError(invalid) {
        categoryError.textContent = invalid ? "Pilih kategori sebelum menyimpan transaksi." : "";
        categoryError.hidden = !invalid;
        if (invalid) categoryTrigger.setAttribute("aria-invalid", "true");
        else categoryTrigger.removeAttribute("aria-invalid");
    }

    function previewAmount() {
        if (!operands.length) return Number(amount.value);
        let total = 0;
        let term = operands[0].value;
        for (const [index, { operator }] of operands.entries()) {
            const next = operands[index + 1]?.value ?? (amount.value ? Number(amount.value) : undefined);
            if (next === undefined) break;
            if (operator === "×") term *= next;
            else if (operator === "÷") term /= next;
            else {
                total += term;
                term = operator === "−" ? -next : next;
            }
        }
        return Math.round(total + term);
    }

    function updateCalculation() {
        const expression = operands.flatMap(({ value, operator }) => [digitsFormat.format(value), operator]);
        if (operands.length && amount.value) expression.push(digitsFormat.format(Number(amount.value)));
        calculation.textContent = expression.join(" ");
        renderCounter(previewAmount());
    }

    function calculateAmount() {
        if (!operands.length) return true;
        if (!amount.value || !amount.checkValidity()) {
            showAmountError("Masukkan angka berikutnya untuk melanjutkan.");
            amount.focus();
            return false;
        }
        const result = previewAmount();
        if (!Number.isSafeInteger(result) || result < 0) {
            showAmountError("Hasil tidak valid. Periksa pembagian nol atau nominal negatif.");
            return false;
        }
        operands = [];
        amount.value = result;
        updateCalculation();
        return true;
    }

    function handleKey(key) {
        showAmountError("");
        if (key === "=") {
            calculateAmount();
        } else if (key === "clear") {
            operands = [];
            amount.value = "";
        } else if (key === "backspace") {
            amount.value = amount.value.slice(0, -1);
        } else if (["×", "÷", "+", "−"].includes(key)) {
            if (amount.value && amount.checkValidity()) {
                operands.push({ value: Number(amount.value), operator: key });
                amount.value = "";
            } else if (!amount.value && operands.length) {
                operands.at(-1).operator = key;
            }
        } else {
            amount.value = (amount.value + key).slice(0, amount.maxLength);
        }
        updateCalculation();
    }

    async function saveEntry(event) {
        event.preventDefault();
        if (pending || submit.disabled) return;
        formError.hidden = true;
        if (!calculateAmount()) {
            amount.focus();
            return;
        }
        const value = Number(amount.value);
        if (!Number.isSafeInteger(value) || value <= 0) {
            showAmountError("Masukkan nominal yang lebih besar dari nol.");
            amount.focus();
            return;
        }
        const transfer = form.elements.type.value === "transfer";
        if (transfer && (!transferFrom.value || !transferTo.value)) {
            showTransferError("Pilih dompet asal dan dompet tujuan.", transferFrom.value ? transferTo : transferFrom);
            return;
        }
        if (transfer && transferFrom.value === transferTo.value) {
            showTransferError("Dompet tujuan harus berbeda dari dompet asal.", transferTo);
            return;
        }
        if (!transfer) {
            refreshEntryCategories();
            if (!category.value) {
                renderQuickCategories();
                showCategoryError(categoryHelp.hidden);
                (categoryHelp.hidden ? categoryTrigger : categoryHelp.querySelector("a")).focus();
                return;
            }
        }

        pending = true;
        submit.disabled = true;
        try {
            const latest = readTransactions();
            const original = latest.find((record) => record.id === editingId);
            if (editingId && !original) {
                formError.textContent = "Transaksi tidak ditemukan. Kembali ke riwayat transaksi.";
                formError.hidden = false;
                return;
            }
            const record = {
                id: original?.id ?? (transfer ? (newTransferId ??= crypto.randomUUID()) : crypto.randomUUID()),
                type: form.elements.type.value,
                category: transfer ? "" : category.value,
                walletId: transfer ? transferFrom.value : wallet.value || null,
                ...(transfer ? { destinationWalletId: transferTo.value } : {}),
                date: date.value,
                note: note.value.trim(),
                amount: value,
                createdAt: original?.createdAt ?? Date.now(),
            };
            if (transfer) {
                const ids = new Set(readWallets().map(({ id }) => id));
                if (!ids.has(record.walletId) || !ids.has(record.destinationWalletId)) {
                    refreshWallets();
                    showTransferError("Dompet sudah tidak tersedia. Pilih kembali dompet yang akan dipakai.");
                    return;
                }
            } else if (record.walletId && (user || record.walletId !== original?.walletId)
                && !readWallets().some(({ id }) => id === record.walletId)) {
                formError.textContent = "Dompet tidak tersedia. Pilih dompet lain atau lanjut tanpa dompet.";
                formError.hidden = false;
                return;
            }
            await saveTransaction(record, Boolean(original));
            location.href = original
                ? recordUrl("transactions/detail", record, context)
                : transfer && backToHistory
                    ? `${historyUrl(record.date.slice(0, 7), "transfer")}&from=transfer`
                    : destination;
        } catch {
            formError.textContent = transfer ? "Transfer belum tersimpan. Coba lagi." : "Transaksi belum tersimpan. Coba lagi.";
            formError.hidden = false;
        } finally {
            pending = false;
            updateTransferControls();
        }
    }

    typePicker.addEventListener("change", () => {
        refreshEntryCategories("");
        showCategoryError(false);
        showTransferError();
        formError.hidden = true;
        updateEntryType();
    });
    transferFields.addEventListener("change", () => showTransferError());
    quickCategories.addEventListener("click", (event) => {
        const selected = event.target.closest("[data-category]")?.dataset.category;
        if (!selected) return;
        category.value = selected;
        showCategoryError(false);
        quickCategories.querySelectorAll("button").forEach((button) => {
            button.setAttribute("aria-pressed", String(button.dataset.category === selected));
        });
    });
    dateShortcut.addEventListener("click", () => {
        date.value = shortcutDate(Number(dateShortcut.dataset.offset));
        updateDateShortcut();
    });
    form.querySelector(".keypad").addEventListener("click", (event) => {
        const key = event.target.closest("[data-key]")?.dataset.key;
        if (key) handleKey(key);
    });
    amount.addEventListener("input", () => {
        showAmountError("");
        updateCalculation();
    });
    amount.addEventListener("keydown", (event) => {
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        const key = { "*": "×", "/": "÷", "-": "−", "+": "+", "=": "=" }[event.key];
        if (!key) return;
        event.preventDefault();
        handleKey(key);
    });
    form.addEventListener("submit", saveEntry);
    form.inert = false;
    window.addEventListener("storage", (event) => {
        if (event.key === walletStorageKey || event.key === null) refreshWallets();
        if (event.key === categoryStorageKey || event.key === null) {
            refreshEntryCategories();
            if (form.elements.type.value !== "transfer") renderQuickCategories();
        }
    });
    window.addEventListener("pageshow", (event) => {
        if (event.persisted) {
            refreshWallets();
            refreshEntryCategories();
            if (form.elements.type.value !== "transfer") renderQuickCategories();
        }
    });
}

function legacyDetail() {
    const name = params.get("name");
    const type = params.get("type") === "income" ? "income" : "expense";
    const category = params.get("category");
    if (name === null || categories.get(category)?.type !== type) return null;
    return {
        fields: {
            name,
            amount: params.get("amount"),
            type: type === "income" ? "Income" : "Expense",
            category,
            date: params.get("date"),
        },
        back: `/transactions?${new URLSearchParams({ type, category })}`,
    };
}

function renderDetail(details) {
    const record = recordId ? readRecords().find((entry) => entry.id === recordId) : null;
    const legacy = recordId ? null : legacyDetail();
    const edit = document.querySelector("#edit-record");
    const remove = document.querySelector("#delete-record");
    details.hidden = false;
    if (!record && !legacy) {
        details.replaceChildren(element("p", "Transaksi tidak ditemukan di browser ini.", "text-white/50"));
        edit.hidden = true;
        remove.hidden = true;
        return;
    }
    const transfer = record?.type === "transfer";
    const walletNames = walletNameIndex();
    const label = record ? categoryName(record.category) : "";
    const fields = record ? {
        name: record.note || (transfer ? "—" : label),
        amount: currency.format(record.amount),
        type: typeLabels[record.type],
        category: label,
        wallet: transactionWalletName(record, walletNames) || "Tanpa dompet",
        destinationWallet: transfer ? walletReferenceName(record.destinationWalletId, walletNames) : "",
        date: formatDate(record.date),
    } : legacy.fields;
    details.querySelectorAll("[data-field]").forEach((row) => {
        const value = fields[row.dataset.field];
        row.hidden = !value;
        if (value) row.querySelector("p").textContent = value;
    });
    if (record && !transfer) {
        details.querySelector('[data-field="category"] img').src = categoryIconUrl(categories.get(record.category)?.icon);
    }
    if (legacy) {
        document.querySelector("#detail-back").href = legacy.back;
        return;
    }
    if (transfer) {
        document.title = "Saldoskop - Detail transfer";
        document.querySelector("#detail-title").textContent = "Detail transfer";
        details.querySelector('[data-field="wallet"] h2').textContent = "Dompet asal";
        remove.textContent = "Hapus transfer";
        document.querySelector("#delete-record-title").textContent = "Hapus transfer ini?";
    }
    const context = recordContext();
    const month = context.month || record.date.slice(0, 7);
    edit.href = recordUrl("transactions/edit", record, context);
    edit.hidden = false;
    const back = context.from === "home" ? "/home" : historyUrl(month, context.type, context.category, false, context.week);
    document.querySelector("#detail-back").href = back;
    document.querySelector('.money-nav [data-destination="add"]').href = `/transactions/new?${new URLSearchParams({ return: "history", month })}`;
    remove.hidden = false;
    const dialog = document.querySelector("#delete-record-dialog");
    const cancel = document.querySelector("#cancel-delete-record");
    const confirm = document.querySelector("#confirm-delete-record");
    const error = document.querySelector("#delete-record-error");
    if (transfer) confirm.textContent = "Hapus transfer";
    document.querySelector("#delete-record-copy").textContent = transfer
        ? `Transfer ${fields.amount} dari ${fields.wallet} ke ${fields.destinationWallet} akan dihapus dan saldo kedua dompet dihitung ulang.`
        : `“${fields.name}” sebesar ${fields.amount} akan dihapus dari Riwayat dan Laporan.`;
    remove.onclick = () => {
        error.hidden = true;
        dialog.showModal();
    };
    cancel.onclick = () => dialog.close();
    dialog.oncancel = (event) => { if (confirm.disabled) event.preventDefault(); };
    confirm.onclick = async () => {
        confirm.disabled = true;
        cancel.disabled = true;
        try {
            await deleteTransaction(record.id);
            location.replace(back);
        } catch {
            error.textContent = transfer ? "Transfer belum dihapus. Coba lagi." : "Transaksi belum dihapus. Coba lagi.";
            error.hidden = false;
            confirm.disabled = false;
            cancel.disabled = false;
        }
    };
}

const form = document.querySelector("#entry-form");
const recent = document.querySelector("#ListLatestRecords");
const details = document.querySelector("#ListDetails");
window.addEventListener("storage", (event) => {
    if (event.key === categoryStorageKey || event.key === null) categories = readCategoriesForDisplay();
});
window.addEventListener("pageshow", (event) => {
    if (event.persisted) categories = readCategoriesForDisplay();
});
if (form) {
    const current = new URL(location.href);
    const route = recordId ? "/transactions/edit" : "/transactions/new";
    if (current.pathname !== route) {
        current.pathname = route;
        history.replaceState(null, "", current);
    }
    document.title = `Saldoskop - ${recordId ? "Edit transaksi" : "Tambah transaksi"}`;
    initEntry(form);
}
if (recent) {
    renderHome(recent);
    window.addEventListener("storage", () => renderHome(recent));
    window.addEventListener("pageshow", (event) => {
        if (event.persisted) renderHome(recent);
    });
}
if (document.querySelector("#history")) initHistory();
if (details) {
    renderDetail(details);
    window.addEventListener("storage", (event) => {
        if (event.key === categoryStorageKey || event.key === null) renderDetail(details);
    });
    window.addEventListener("pageshow", (event) => {
        if (event.persisted) renderDetail(details);
    });
}
