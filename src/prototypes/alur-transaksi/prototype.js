import { attachCalendar, formatCalendarValue, shiftCalendarMonth } from "../../js/calendar.js";
import { attachDropdown } from "../../js/dropdown.js";
import { recordCategories, categoryLabels } from "../../js/record-categories.js";

const demoDate = "2026-12-28";
const demoYesterday = "2026-12-27";
const demoMonth = demoDate.slice(0, 7);
const initialPage = new URLSearchParams(location.search).get("view") === "report" ? "report" : "history";
const icons = "../../assets/images/icons/";
const illustrations = "../../assets/images/illustrations/";
const rupiah = new Intl.NumberFormat("id-ID");
const compact = new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 });
const money = (value) => `${value < 0 ? "−" : ""}Rp ${rupiah.format(Math.abs(value))}`;
const typeNames = { expense: "Pengeluaran", income: "Pemasukan" };
const headingNames = { home: "Beranda", history: "Transaksi", report: "Transaksi", wallets: "Dompet", categories: "Kategori", detail: "Detail transaksi" };
const walletData = [
    { id: "bca", name: "BCA", opening: 1000000, tone: "blue" },
    { id: "cash", name: "Tunai", opening: 350000, tone: "yellow" },
];
const walletNames = new Map(walletData.map(({ id, name }) => [id, name]));
const seed = [
    { id: "lunch", date: "2026-12-11", type: "expense", category: "Food & Dining", wallet: "bca", amount: 35000, note: "Makan siang" },
    { id: "ride", date: "2026-12-05", type: "expense", category: "Transportation", wallet: "cash", amount: 50000, note: "Ojek ke kantor" },
    { id: "project", date: "2026-12-09", type: "income", category: "Freelance", wallet: "bca", amount: 500000, note: "Desain landing page" },
    { id: "grocery", date: "2026-11-28", type: "expense", category: "Shopping", wallet: "bca", amount: 82000, note: "Belanja bulanan" },
    { id: "commute", date: "2026-12-07", type: "expense", category: "Transportation", wallet: "bca", amount: 60000, note: "Isi kartu transportasi" },
    { id: "supplies", date: "2026-12-16", type: "expense", category: "Shopping", wallet: "bca", amount: 145000, note: "Belanja kebutuhan rumah" },
    { id: "dinner", date: "2026-12-22", type: "expense", category: "Food & Dining", wallet: "bca", amount: 75000, note: "Makan malam" },
    { id: "sale", date: "2026-12-04", type: "income", category: "Sales", wallet: "bca", amount: 225000, note: "Penjualan buku" },
    { id: "invoice", date: "2026-12-23", type: "income", category: "Freelance", wallet: "bca", amount: 350000, note: "Ilustrasi untuk klien" },
];

const byId = (id) => document.getElementById(id);
const find = (selector) => document.querySelector(selector);
const setText = (id, value) => { byId(id).textContent = value; };
const toggle = (id, show) => { byId(id).hidden = !show; };

function element(tag, className, content) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (content !== undefined) node.textContent = content;
    return node;
}

function image(src, className) {
    const node = element("img", className);
    node.src = src;
    node.alt = "";
    return node;
}

const state = {
    page: initialPage,
    records: [...seed],
    chartMonth: demoMonth,
    reportWeek: null,
    historyWeek: null,
    detailId: null,
    detailFrom: "history",
    formFrom: "history",
    formOriginal: null,
    originalDraft: null,
    noticeId: null,
    pendingAction: null,
};

const typeOptions = Object.entries(typeNames).map(([value, label]) => ({ value, label }));
const allTypes = [{ value: "", label: "Semua jenis" }, ...typeOptions];
const amount = byId("amount");
const form = byId("entry-form");
const search = byId("search");
const dialog = byId("confirmation");
const counterCells = new Map();
let operands = [];

function categoryOptions(type) {
    const choices = type ? recordCategories[type] : [...recordCategories.expense, ...recordCategories.income];
    return choices.map(([value, icon]) => ({ value, label: categoryLabels[value], icon: icons + icon }));
}

const historyCategory = attachDropdown(byId("history-category"), { label: "Kategori", onSelect: renderTransactions });
const historyType = attachDropdown(byId("history-type"), {
    label: "Jenis transaksi", options: allTypes,
    onSelect: () => {
        refreshHistoryCategories();
        renderTransactions();
    },
});
const reportType = attachDropdown(byId("report-type"), {
    label: "Jenis laporan", options: typeOptions, value: "expense", onSelect: renderTransactions,
});
const month = attachCalendar(byId("month"), { value: demoMonth, mode: "month", onSelect: renderTransactions });
const entryCategory = attachDropdown(byId("entry-category"), {
    label: "Kategori transaksi", placeholder: "Pilih kategori", required: true,
    onSelect: () => { renderQuickCategories(); updateEntry(); },
});
const entryWallet = attachDropdown(byId("entry-wallet"), {
    label: "Dompet/Sumber dana", placeholder: "Dompet/Sumber dana",
    options: [{ value: "", label: "Tanpa dompet" }, ...walletData.map(({ id, name }) => ({ value: id, label: name, icon: icons + "cards-white.svg" }))],
    onSelect: updateEntry,
});
const sourceBalance = element("span", "prototype-source-balance");
sourceBalance.setAttribute("aria-hidden", "true");
byId("entry-wallet").append(sourceBalance);
const date = attachCalendar(byId("entry-date"), { value: demoDate, onSelect: updateEntry });

function refreshHistoryCategories(value = historyCategory.value) {
    historyCategory.setOptions([{ value: "", label: "Semua kategori" }, ...categoryOptions(historyType.value)], value);
}

function contribution(record) {
    return record.type === "income" ? record.amount : -record.amount;
}

function balance(id, records = state.records) {
    const wallet = walletData.find((item) => item.id === id);
    return records.reduce((total, record) => record.wallet === id ? total + contribution(record) : total, wallet.opening);
}

function relatedBalances(before, after) {
    const ids = new Set([before?.wallet, after?.wallet].filter(Boolean));
    return [...ids].map((id) => {
        const start = balance(id);
        const removed = before?.wallet === id ? contribution(before) : 0;
        const added = after?.wallet === id ? contribution(after) : 0;
        return { id, start, end: start - removed + added };
    });
}

function renderImpact(container, title, lines, emptyText = "Transaksi tanpa dompet tidak mengubah saldo.") {
    container.replaceChildren(element("h3", "prototype-impact-title", title));
    if (!lines.length) {
        container.append(element("p", "", emptyText));
        return;
    }
    lines.forEach(({ id, start, end }) => {
        const row = element("div", "prototype-impact-row");
        const figures = element("span", "prototype-impact-amount");
        if (start !== end) figures.append(element("small", "", money(start)), element("span", "", "→"));
        figures.append(element("strong", "", money(end)));
        row.append(element("span", "prototype-impact-name", walletNames.get(id)), figures);
        container.append(row);
    });
}

function iconFor(record) {
    return recordCategories[record.type].find(([name]) => name === record.category)?.[1] ?? "note-white.svg";
}

function recordName(record) {
    return record.note || categoryLabels[record.category];
}

function signed(record) {
    return `${record.type === "income" ? "+" : "−"}${money(record.amount)}`;
}

function recordButton(record) {
    const node = byId("record-template").content.firstElementChild.cloneNode(true);
    node.dataset.record = record.id;
    node.querySelector("img").src = icons + iconFor(record);
    node.querySelector("[data-name]").textContent = recordName(record);
    node.querySelector("[data-meta]").textContent = `${categoryLabels[record.category]} · ${walletNames.get(record.wallet) ?? "Tanpa dompet"}`;
    const sum = node.querySelector("[data-amount]");
    sum.textContent = signed(record);
    sum.className = record.type === "income" ? "text-uang-green" : "record-expense";
    return node;
}

function sorted(records = state.records) {
    return [...records].reverse().sort((a, b) => b.date.localeCompare(a.date));
}

function addButton(label, handler, className = "money-text-link") {
    const button = element("button", className, label);
    button.type = "button";
    button.addEventListener("click", handler);
    return button;
}

function emptyPanel(title, description, action, artwork) {
    const panel = element("div", "money-empty prototype-empty");
    const copy = element("div");
    copy.append(element("h3", "", title), element("p", "", description), action);
    const graphic = artwork ? image(illustrations + artwork, "money-empty-mascot") : image(icons + "note-favorite-white.svg");
    panel.append(graphic, copy);
    return panel;
}

function matches(record) {
    const type = historyType.value;
    const category = historyCategory.value;
    const query = search.value.trim().toLocaleLowerCase("id-ID");
    const text = `${recordName(record)} ${categoryLabels[record.category]} ${walletNames.get(record.wallet) ?? ""} ${record.amount}`;
    return (state.historyWeek === null || weekIndex(record) === state.historyWeek)
        && (!type || record.type === type) && (!category || record.category === category)
        && text.toLocaleLowerCase("id-ID").includes(query);
}

function renderTransactions() {
    if (!["history", "report"].includes(state.page)) return;
    if (state.chartMonth !== month.value) {
        state.chartMonth = month.value;
        state.reportWeek = null;
        state.historyWeek = null;
    }
    const reporting = state.page === "report";
    const records = sorted().filter((record) => record.date.startsWith(month.value));
    toggle("search-group", !reporting);
    toggle("history-type", !reporting);
    toggle("history-category", !reporting);
    toggle("report-type", reporting);
    toggle("clear-search", Boolean(search.value));
    toggle("history-heading", !reporting);
    toggle("history-week", !reporting && state.historyWeek !== null);
    find('.money-view-tabs [aria-current]')?.removeAttribute("aria-current");
    find(`.money-view-tabs [data-page="${state.page}"]`).setAttribute("aria-current", "page");
    const activity = byId("activity");
    activity.replaceChildren();
    if (reporting) {
        renderReport(activity, records.filter((record) => record.type === reportType.value));
        return;
    }

    if (state.historyWeek !== null) {
        const week = monthlyWeeks()[state.historyWeek];
        setText("history-week", `${week.label} ${formatCalendarValue(month.value)} ×`);
    }
    const selected = records.filter(matches);
    setText("activity-count", `${selected.length} transaksi`);
    if (!selected.length) {
        activity.append(search.value || historyType.value || historyCategory.value || state.historyWeek !== null
            ? emptyPanel("Tidak ada hasil", "Coba kata kunci atau kategori lain.", addButton("Hapus filter", resetFilters))
            : emptyPanel("Belum ada transaksi", "Transaksi di bulan ini akan muncul di sini.", addButton("Catat transaksi", () => openForm()), "saldoskop-teleskop.webp"));
        return;
    }
    const groups = new Map();
    selected.forEach((record) => {
        if (!groups.has(record.date)) {
            const group = element("section", "record-group");
            group.append(element("h2", "", formatCalendarValue(record.date)));
            groups.set(record.date, group);
            activity.append(group);
        }
        groups.get(record.date).append(recordButton(record));
    });
}

function weekIndex(record) {
    return Math.floor((Number(record.date.slice(-2)) - 1) / 7);
}

function monthlyWeeks() {
    const [year, monthNumber] = month.value.split("-").map(Number);
    const lastDay = new Date(0);
    lastDay.setUTCFullYear(year, monthNumber, 0);
    const end = lastDay.getUTCDate();
    return Array.from({ length: Math.ceil(end / 7) }, (_, index) => ({
        label: `${index * 7 + 1}–${Math.min(index * 7 + 7, end)}`,
        total: 0,
    }));
}

function renderTrend(records) {
    const weeks = monthlyWeeks();
    records.forEach((record) => { weeks[weekIndex(record)].total += record.amount; });
    const target = Math.max(...weeks.map((week) => week.total)) / 3;
    const magnitude = 10 ** Math.floor(Math.log10(target));
    const step = Math.max(1, [1, 2, 2.5, 5, 10].find((factor) => factor * magnitude >= target) * magnitude);
    const figure = element("figure", "prototype-trend");
    figure.setAttribute("aria-labelledby", "trend-title");
    const title = element("h3", "prototype-heading", "Tren per minggu");
    title.id = "trend-title";
    const frame = element("div", "prototype-chart-frame");
    const scale = element("div", "prototype-chart-scale");
    scale.setAttribute("aria-hidden", "true");
    [3, 2, 1, 0].forEach((index) => scale.append(element("span", "", index ? `Rp ${compact.format(step * index)}` : "Rp 0")));
    const columns = element("div", "prototype-chart-columns");
    columns.style.gridTemplateColumns = `repeat(${weeks.length}, minmax(0, 1fr))`;
    const grid = element("div", "prototype-chart-grid");
    grid.setAttribute("aria-hidden", "true");
    for (let line = 0; line < 4; line++) grid.append(element("span"));
    columns.append(grid);
    const selected = state.reportWeek;
    weeks.forEach(({ label, total }, index) => {
        const bar = addButton("", () => selectWeek(selected === index ? null : index, `report-week-${index}`), "prototype-chart-button");
        bar.id = `report-week-${index}`;
        bar.setAttribute("aria-pressed", String(selected === index));
        bar.setAttribute("aria-label", `Tanggal ${label} ${formatCalendarValue(month.value)}, ${money(total)}`);
        bar.title = `${label} · ${money(total)}`;
        const plot = element("span", "prototype-chart-track");
        const fill = element("span", "prototype-chart-bar");
        fill.style.setProperty("--bar-height", `${total / (step * 3) * 100}%`);
        fill.toggleAttribute("data-empty", total === 0);
        plot.append(fill);
        bar.append(plot, element("span", "prototype-chart-label", label));
        columns.append(bar);
    });
    frame.append(scale, columns);
    const caption = element("figcaption", "prototype-chart-caption");
    caption.setAttribute("aria-live", "polite");
    if (selected === null) {
        caption.append(element("span", "", "Pilih batang untuk merinci minggu."));
    } else {
        const week = weeks[selected];
        const value = element("span");
        value.append(element("span", "", `${week.label} ${formatCalendarValue(month.value).split(" ")[0]}`),
            element("strong", "", money(week.total)));
        caption.append(value, addButton("Semua minggu", () => selectWeek(null, `report-week-${selected}`)));
    }
    figure.append(title, frame, caption);
    return figure;
}

function selectWeek(index, returnFocus) {
    state.reportWeek = index;
    renderTransactions();
    byId(returnFocus)?.focus({ preventScroll: true });
}

function renderReport(activity, records) {
    const total = records.reduce((sum, record) => sum + record.amount, 0);
    const summary = element("section", "prototype-report-sum");
    summary.append(element("span", "", `Total ${typeNames[reportType.value].toLowerCase()}`), element("strong", "", money(total)));
    activity.append(summary);
    if (!records.length) {
        activity.append(emptyPanel("Belum ada data untuk laporan", "Catat transaksi untuk melihat rincian per kategori.", addButton("Catat transaksi", () => openForm()), "saldoskop-laporan.webp"));
        return;
    }
    summary.append(renderTrend(records));
    const selected = state.reportWeek;
    const range = selected === null ? records : records.filter((record) => weekIndex(record) === selected);
    const section = element("section", "prototype-category-chart");
    section.append(element("h3", "prototype-heading", "Rincian per kategori"));
    activity.append(section);
    if (!range.length) {
        section.append(element("p", "prototype-help", "Belum ada transaksi pada minggu ini."));
        return;
    }
    const rangeTotal = range.reduce((sum, record) => sum + record.amount, 0);
    const totals = new Map();
    range.forEach((record) => totals.set(record.category, (totals.get(record.category) ?? 0) + record.amount));
    [...totals].sort((a, b) => b[1] - a[1]).forEach(([category, sum]) => {
        const percent = sum / rangeTotal * 100;
        const row = addButton("", () => filterByCategory(category, reportType.value, selected), "report-row prototype-report-row");
        const progress = element("progress");
        progress.max = 100;
        progress.value = percent;
        progress.setAttribute("aria-label", `Persentase ${categoryLabels[category]}`);
        row.append(element("strong", "", categoryLabels[category]), element("strong", "", money(sum)),
            element("span", "report-share", `${Math.round(percent)}% dari total`), progress);
        section.append(row);
    });
}

function renderHome() {
    setText("home-balance", money(walletData.reduce((sum, { id }) => sum + balance(id), 0)));
    byId("home-records").replaceChildren(...sorted().slice(0, 4).map(recordButton));
}

function renderWallets() {
    byId("wallet-list").replaceChildren(...walletData.map((wallet) => {
        const card = element("section", `money-wallet prototype-wallet-card money-wallet-${wallet.tone}`);
        const details = element("div", "wallet-card-details");
        const graphic = image(illustrations + "saldoskop-dompet.webp", "prototype-wallet-figure");
        graphic.width = 320;
        graphic.height = 320;
        details.append(element("small", "", "Saldo saat ini"), element("strong", "wallet-card-balance", money(balance(wallet.id))));
        card.append(element("h2", "wallet-card-name", wallet.name), details, graphic);
        return card;
    }));
}

function renderCategories() {
    byId("category-list").replaceChildren(...Object.keys(typeNames).map((type) => {
        const block = element("section", "prototype-category-block");
        block.append(element("h2", "prototype-heading", typeNames[type]));
        categoryOptions(type).forEach(({ value, label, icon }) => {
            const button = addButton("", () => filterByCategory(value, type), "record-control");
            button.append(image(icon), element("span", "", label));
            block.append(button);
        });
        return block;
    }));
}

function filterByCategory(category, type, week = null) {
    historyType.value = type;
    refreshHistoryCategories(category);
    search.value = "";
    state.historyWeek = week;
    showPage("history");
}

function resetFilters() {
    historyType.value = "";
    refreshHistoryCategories("");
    search.value = "";
    state.historyWeek = null;
    renderTransactions();
}

function currentRecord() {
    return state.records.find(({ id }) => id === state.detailId);
}

function renderDetail() {
    const record = currentRecord();
    byId("detail-icon").src = icons + iconFor(record);
    setText("detail-name", recordName(record));
    setText("detail-amount", signed(record));
    byId("detail-amount").className = record.type === "income" ? "text-uang-green" : "record-expense";
    setText("detail-type", typeNames[record.type]);
    setText("detail-category", categoryLabels[record.category]);
    setText("detail-wallet", walletNames.get(record.wallet) ?? "Tanpa dompet");
    setText("detail-date", formatCalendarValue(record.date));
    const lines = record.wallet ? [{ id: record.wallet, start: balance(record.wallet), end: balance(record.wallet) }] : [];
    renderImpact(byId("detail-impact"), "Saldo saat ini", lines);
}

function showPage(page, focus = true) {
    state.page = page;
    toggle("notice", false);
    const transactions = page === "history" || page === "report";
    document.querySelectorAll("[data-screen]").forEach((screen) => {
        screen.hidden = screen.dataset.screen !== (transactions ? "transactions" : page);
    });
    toggle("back", page === "form" || page === "detail");
    find(".prototype-brand").hidden = page === "form" || page === "detail";
    toggle("header-add", transactions || page === "home");
    find(".money-nav").hidden = page === "form";
    find(".money-nav [aria-current]")?.removeAttribute("aria-current");
    const activePage = transactions ? "report" : page;
    find(`.money-nav [data-page="${activePage}"]`)?.setAttribute("aria-current", page === "history" ? "location" : "page");
    const title = page === "form" ? (state.formOriginal ? "Edit transaksi" : "Tambah transaksi") : headingNames[page];
    setText("page-title", title);

    if (transactions) renderTransactions();
    else if (page === "home") renderHome();
    else if (page === "wallets") renderWallets();
    else if (page === "categories") renderCategories();
    else if (page === "detail") renderDetail();

    window.scrollTo(0, 0);
    if (focus) byId("page-title").focus({ preventScroll: true });
}

function openRecord(id) {
    state.detailFrom = state.page;
    state.detailId = id;
    showPage("detail");
}

function showNotice(message, id = null) {
    state.noticeId = id;
    toggle("notice-record", Boolean(id));
    toggle("notice", true);
    setText("notice-text", message);
}

function openForm(record = null) {
    state.formFrom = state.page;
    state.formOriginal = record;
    const type = record?.type ?? ((state.page === "report" ? reportType.value : state.page === "history" ? historyType.value : "") || "expense");
    const category = record?.category ?? (state.page === "history" ? historyCategory.value : "");
    form.elements.type.value = type;
    amount.value = record?.amount ?? "";
    form.elements.note.value = record?.note ?? "";
    entryCategory.setOptions(categoryOptions(type), category);
    entryWallet.value = record?.wallet ?? "";
    date.value = record?.date ?? (["history", "report"].includes(state.page) && month.value !== demoMonth ? `${month.value}-01` : demoDate);
    operands = [];
    state.originalDraft = draft();
    renderQuickCategories();
    updateEntry();
    showPage("form");
}

function evaluatedAmount() {
    if (!amount.value) return operands.length ? NaN : 0;
    let result = 0;
    let term = operands[0]?.value ?? Number(amount.value);
    operands.forEach(({ operator }, index) => {
        const next = operands[index + 1]?.value ?? Number(amount.value);
        if (operator === "×") term *= next;
        else if (operator === "÷") term /= next;
        else {
            result += term;
            term = operator === "−" ? -next : next;
        }
    });
    return Math.round(result + term);
}

function draft() {
    return {
        type: form.elements.type.value,
        amount: evaluatedAmount(),
        category: entryCategory.value,
        wallet: entryWallet.value,
        date: date.value,
        note: form.elements.note.value.trim(),
    };
}

function renderQuickCategories() {
    const options = categoryOptions(form.elements.type.value);
    const available = new Map(options.map((item) => [item.value, item]));
    const recent = sorted(state.records.filter((record) => record.type === form.elements.type.value)).map(({ category }) => category);
    const choices = [...new Set([entryCategory.value, ...recent, ...available.keys()])]
        .filter((value) => available.has(value)).slice(0, 4);
    byId("quick-categories").replaceChildren(...choices.map((value) => {
        const { icon, label } = available.get(value);
        const button = addButton("", () => {
            entryCategory.value = value;
            byId("quick-categories").querySelectorAll("button").forEach((choice) => {
                choice.setAttribute("aria-pressed", String(choice === button));
            });
            updateEntry();
        });
        button.className = "";
        button.append(image(icon));
        button.setAttribute("aria-label", label);
        button.setAttribute("aria-pressed", String(entryCategory.value === value));
        button.title = label;
        return button;
    }));
}

function renderCounter(value) {
    const formatted = Number.isSafeInteger(value) ? rupiah.format(value).replace("-", "−") : "—";
    const announcement = formatted === "—" ? "Hasil tidak valid" : `Nominal Rp ${formatted}`;
    if (byId("counter-announcement").textContent !== announcement) setText("counter-announcement", announcement);
    const counter = byId("counter-digits");
    counter.classList.toggle("counter-wide", formatted.length > 11);
    let place = 0;
    const cells = [...formatted].reverse().map((character) => {
        const digit = /^[0-9]$/.test(character);
        const key = digit ? `digit-${place++}` : `separator-${place}-${character}`;
        if (!counterCells.has(key)) {
            const cell = element("span", digit ? "counter-digit" : "counter-separator", digit ? undefined : character);
            if (digit) {
                const reel = element("span", "counter-reel");
                for (let index = 0; index < 10; index++) reel.append(element("span", "", String(index)));
                cell.append(reel);
            }
            counterCells.set(key, cell);
        }
        const cell = counterCells.get(key);
        if (digit) cell.firstElementChild.style.setProperty("--digit", character);
        return cell;
    }).reverse();
    const visible = new Set(cells);
    [...counter.children].forEach((cell) => { if (!visible.has(cell)) cell.remove(); });
    cells.forEach((cell, index) => {
        if (counter.children[index] !== cell) counter.insertBefore(cell, counter.children[index] ?? null);
    });
}

function updateEntry() {
    const proposed = draft();
    const valid = Number.isSafeInteger(proposed.amount) && proposed.amount > 0;
    const expression = operands.flatMap(({ value, operator }) => [rupiah.format(value), operator]);
    if (operands.length && amount.value) expression.push(rupiah.format(Number(amount.value)));
    setText("calculation", expression.join(" "));
    renderCounter(proposed.amount);
    setText("entry-date-shortcut", date.value === demoDate ? "Kemarin?" : "Hari ini?");
    toggle("amount-error", false);
    toggle("category-error", false);
    [amount, byId("entry-category")].forEach((control) => control.removeAttribute("aria-invalid"));
    const source = byId("entry-wallet");
    if (!proposed.wallet) source.firstElementChild.textContent = "Dompet/Sumber dana";
    const estimate = valid && proposed.wallet ? relatedBalances(state.formOriginal, proposed).find(({ id }) => id === proposed.wallet) : undefined;
    setText("wallet-estimate", estimate ? `Saldo setelah simpan: ${money(estimate.end)}` : "");
    sourceBalance.textContent = estimate ? `Saldo akhir ${money(estimate.end)}` : "";
    sourceBalance.title = estimate ? `Saldo setelah simpan: ${money(estimate.end)}` : "";
    sourceBalance.hidden = !estimate;
}

function enterKey(key) {
    if (key === "clear") {
        amount.value = "";
        operands = [];
    } else if (key === "backspace") {
        amount.value = amount.value.slice(0, -1);
    } else if (["×", "÷", "+", "−"].includes(key)) {
        if (amount.value) {
            operands.push({ value: Number(amount.value), operator: key });
            amount.value = "";
        } else if (operands.length) {
            operands.at(-1).operator = key;
        }
    } else if (key === "=") {
        const value = evaluatedAmount();
        if (Number.isSafeInteger(value) && value >= 0) {
            amount.value = value;
            operands = [];
        }
    } else {
        amount.value = (amount.value + key).slice(0, amount.maxLength);
    }
    updateEntry();
}

function entryError(message, control) {
    const errorId = control === amount ? "amount-error" : "category-error";
    setText(errorId, message);
    toggle(errorId, true);
    control.setAttribute("aria-invalid", "true");
    control.focus();
}

function saveEntry(event) {
    event.preventDefault();
    const values = draft();
    if (!Number.isSafeInteger(values.amount) || values.amount <= 0) {
        entryError("Masukkan nominal yang lebih besar dari nol.", amount);
        return;
    }
    if (!values.category) {
        entryError("Pilih kategori sebelum menyimpan transaksi.", byId("entry-category"));
        return;
    }
    const previous = state.formOriginal;
    const record = { ...values, id: previous?.id ?? crypto.randomUUID() };
    const changes = relatedBalances(previous, record);
    state.records = previous
        ? state.records.map((item) => item.id === record.id ? record : item)
        : [...state.records, record];
    showPage(state.formFrom);
    const changed = changes.filter(({ start, end }) => start !== end);
    const walletMessage = changed.length === 1 ? ` Saldo ${walletNames.get(changed[0].id)} sekarang ${money(changed[0].end)}.`
        : changed.length ? " Saldo dompet diperbarui." : "";
    showNotice((previous ? "Perubahan tersimpan." : "Transaksi tersimpan.") + walletMessage, previous ? null : record.id);
}

function confirmAction({ kind, title, copy, accept, cancel, action, lines = [] }) {
    dialog.dataset.kind = kind;
    dialog.returnValue = "";
    state.pendingAction = action;
    setText("confirm-title", title);
    setText("confirm-copy", copy);
    setText("confirm-cancel", cancel);
    setText("confirm-action", accept);
    toggle("confirm-impact", Boolean(lines.length));
    if (lines.length) renderImpact(byId("confirm-impact"), "Saldo setelah dihapus", lines);
    dialog.showModal();
}

function deleteRecord() {
    const record = currentRecord();
    const lines = relatedBalances(record, null);
    confirmAction({
        kind: "delete",
        title: "Hapus transaksi ini?",
        copy: `“${recordName(record)}” sebesar ${money(record.amount)} akan dihapus dari Riwayat dan Laporan.`,
        accept: "Hapus transaksi",
        cancel: "Batal",
        lines,
        action: () => {
            state.records = state.records.filter(({ id }) => id !== record.id);
            showPage(state.detailFrom);
            const message = lines.length ? ` Saldo ${walletNames.get(lines[0].id)} sekarang ${money(lines[0].end)}.` : "";
            showNotice("Transaksi dihapus." + message);
        },
    });
}

function back() {
    if (state.page === "detail") {
        showPage(state.detailFrom);
        return;
    }
    if (!operands.length && JSON.stringify(draft()) === JSON.stringify(state.originalDraft)) {
        showPage(state.formFrom);
        return;
    }
    confirmAction({
        kind: "draft",
        title: "Buang perubahan?",
        copy: "Isian yang belum disimpan akan hilang.",
        accept: "Buang draf",
        cancel: "Lanjut edit",
        action: () => showPage(state.formFrom),
    });
}

document.addEventListener("click", (event) => {
    const link = event.target.closest("a[data-page]");
    if (link) {
        event.preventDefault();
        if (state.page === "form") back();
        else showPage(link.dataset.page);
    }
    const item = event.target.closest("button[data-record]");
    if (item) openRecord(item.dataset.record);
});

byId("back").addEventListener("click", back);
byId("header-add").addEventListener("click", () => openForm());
byId("wallet-add").addEventListener("click", () => openForm());
byId("nav-add").addEventListener("click", (event) => {
    event.preventDefault();
    openForm();
});
byId("edit").addEventListener("click", () => openForm(currentRecord()));
byId("delete").addEventListener("click", deleteRecord);
byId("notice-close").addEventListener("click", () => toggle("notice", false));
byId("notice-record").addEventListener("click", () => openRecord(state.noticeId));
byId("clear-search").addEventListener("click", () => {
    search.value = "";
    renderTransactions();
    search.focus();
});
byId("history-week").addEventListener("click", () => {
    state.historyWeek = null;
    renderTransactions();
    byId("activity-title").setAttribute("tabindex", "-1");
    byId("activity-title").focus();
});
search.addEventListener("input", renderTransactions);

function chooseMonth(value) {
    month.value = value;
    renderTransactions();
}

byId("previous-month").addEventListener("click", () => chooseMonth(shiftCalendarMonth(month.value, -1)));
byId("next-month").addEventListener("click", () => chooseMonth(shiftCalendarMonth(month.value, 1)));
byId("current-month").addEventListener("click", () => chooseMonth(demoMonth));
byId("entry-date-shortcut").addEventListener("click", () => {
    date.value = date.value === demoDate ? demoYesterday : demoDate;
    updateEntry();
});
byId("reset-demo").addEventListener("click", () => {
    state.records = [...seed];
    state.reportWeek = null;
    reportType.value = "expense";
    month.value = demoMonth;
    resetFilters();
    showPage(initialPage);
});
dialog.addEventListener("close", () => {
    const action = state.pendingAction;
    state.pendingAction = null;
    if (dialog.returnValue === "confirm") action?.();
});
form.querySelector(".entry-type").addEventListener("change", () => {
    entryCategory.setOptions(categoryOptions(form.elements.type.value), "");
    renderQuickCategories();
    updateEntry();
});
form.querySelector(".keypad").addEventListener("click", (event) => {
    const button = event.target.closest("[data-key]");
    if (button) enterKey(button.dataset.key);
});
amount.addEventListener("input", () => {
    amount.value = amount.value.replace(/[^0-9]/g, "");
    updateEntry();
});
amount.addEventListener("keydown", (event) => {
    const key = { "*": "×", "/": "÷", "-": "−", "+": "+", "=": "=" }[event.key];
    if (key && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault();
        enterKey(key);
    }
});
form.addEventListener("submit", saveEntry);
refreshHistoryCategories("");
showPage(initialPage, false);
