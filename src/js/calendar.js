const longDate = new Intl.DateTimeFormat("id-ID", { dateStyle: "long" });
const namedDate = new Intl.DateTimeFormat("id-ID", { dateStyle: "full" });
const longMonth = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" });
const shortMonth = new Intl.DateTimeFormat("id-ID", { month: "short" });
const weekdays = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];

export function localDate(value = new Date()) {
    const pad = (number) => String(number).padStart(2, "0");
    return [String(value.getFullYear()).padStart(4, "0"), pad(value.getMonth() + 1), pad(value.getDate())].join("-");
}

function calendarDate(year, month, day = 1) {
    const value = new Date(0);
    value.setHours(12, 0, 0, 0);
    value.setFullYear(year, month, day);
    return value;
}

function parseDate(value) {
    const [year, month, day = 1] = value.split("-").map(Number);
    return calendarDate(year, month - 1, day);
}

export function formatCalendarValue(value) {
    return (value.length === 7 ? longMonth : longDate).format(parseDate(value));
}

function addDays(date, offset) {
    return calendarDate(date.getFullYear(), date.getMonth(), date.getDate() + offset);
}

function addMonths(date, offset) {
    const target = calendarDate(date.getFullYear(), date.getMonth() + offset);
    const lastDay = calendarDate(target.getFullYear(), target.getMonth() + 1, 0).getDate();
    target.setDate(Math.min(date.getDate(), lastDay));
    return target;
}

function supported(date) {
    return date.getFullYear() >= 1 && date.getFullYear() <= 9999;
}

export function shiftCalendarMonth(value, offset) {
    const date = addMonths(parseDate(value), offset);
    return supported(date) ? localDate(date).slice(0, 7) : value;
}

export function attachCalendar(trigger, { value, mode = "day", onSelect }) {
    let selected = value;
    let cursor = parseDate(value);
    let view = mode;

    const dialog = document.createElement("dialog");
    dialog.className = "uang-calendar";
    dialog.id = `${trigger.id}-calendar`;
    dialog.innerHTML = `
        <header class="calendar-header">
            <h2></h2>
            <button type="button" class="calendar-close" aria-label="Tutup kalender">×</button>
        </header>
        <div class="calendar-period">
            <button type="button" class="calendar-prev">‹</button>
            <p class="sr-only calendar-status" aria-live="polite"></p>
            <button type="button" class="calendar-heading"></button>
            <span class="calendar-year"></span>
            <button type="button" class="calendar-next">›</button>
        </div>
        <div class="calendar-grid" role="grid"></div>
        <footer class="calendar-footer"><button type="button" class="calendar-today"></button></footer>
    `;
    const title = dialog.querySelector("h2");
    const period = dialog.querySelector(".calendar-heading");
    const year = dialog.querySelector(".calendar-year");
    const status = dialog.querySelector(".calendar-status");
    const prev = dialog.querySelector(".calendar-prev");
    const next = dialog.querySelector(".calendar-next");
    const grid = dialog.querySelector(".calendar-grid");
    const todayButton = dialog.querySelector(".calendar-today");

    title.id = `${dialog.id}-title`;
    title.textContent = mode === "day" ? "Pilih tanggal" : "Pilih bulan";
    dialog.setAttribute("aria-labelledby", title.id);
    trigger.setAttribute("aria-haspopup", "dialog");
    trigger.setAttribute("aria-controls", dialog.id);
    trigger.setAttribute("aria-expanded", "false");
    todayButton.textContent = mode === "day" ? "Hari ini" : "Bulan ini";
    document.body.append(dialog);
    updateTrigger();

    function updateTrigger() {
        const label = formatCalendarValue(selected);
        trigger.querySelector("[data-calendar-value]").textContent = label;
        trigger.setAttribute("aria-label", `${title.textContent}, ${label}`);
    }

    function choose(date) {
        selected = localDate(date).slice(0, mode === "month" ? 7 : 10);
        updateTrigger();
        dialog.close();
        onSelect?.(selected);
    }

    function render(focusChoice = false) {
        const isDay = view === "day";
        const current = localDate(cursor).slice(0, isDay ? 10 : 7);
        const today = localDate().slice(0, isDay ? 10 : 7);
        const periodText = isDay ? longMonth.format(cursor) : String(cursor.getFullYear());
        const offset = isDay ? 1 : 12;
        const unit = isDay ? "Bulan" : "Tahun";
        period.textContent = periodText;
        period.hidden = !isDay;
        period.setAttribute("aria-label", `${periodText}, pilih bulan dan tahun`);
        year.textContent = periodText;
        year.hidden = isDay;
        if (status.textContent !== periodText) status.textContent = periodText;
        grid.setAttribute("aria-label", periodText);
        grid.classList.toggle("calendar-months", !isDay);
        prev.setAttribute("aria-label", `${unit} sebelumnya`);
        next.setAttribute("aria-label", `${unit} berikutnya`);
        prev.disabled = !supported(addMonths(cursor, -offset));
        next.disabled = !supported(addMonths(cursor, offset));

        const rowCount = isDay ? 6 : 4;
        const columns = isDay ? 7 : 3;
        const first = calendarDate(cursor.getFullYear(), cursor.getMonth());
        const firstCell = addDays(first, -((first.getDay() + 6) % 7));
        grid.replaceChildren();

        if (isDay) {
            const header = document.createElement("div");
            header.className = "calendar-row calendar-weekdays";
            header.setAttribute("role", "row");
            weekdays.forEach((name) => {
                const cell = document.createElement("span");
                cell.setAttribute("role", "columnheader");
                cell.setAttribute("aria-label", name);
                cell.textContent = name.slice(0, 3);
                header.append(cell);
            });
            grid.append(header);
        }

        for (let row = 0; row < rowCount; row++) {
            const line = document.createElement("div");
            line.className = "calendar-row";
            line.setAttribute("role", "row");
            for (let column = 0; column < columns; column++) {
                const index = row * columns + column;
                const date = isDay ? addDays(firstCell, index) : calendarDate(cursor.getFullYear(), index);
                const key = localDate(date).slice(0, isDay ? 10 : 7);
                const cell = document.createElement("div");
                cell.setAttribute("role", "gridcell");
                cell.setAttribute("aria-selected", String(key === selected.slice(0, key.length)));

                const button = document.createElement("button");
                button.type = "button";
                button.className = "calendar-choice";
                button.dataset.value = key;
                button.tabIndex = key === current ? 0 : -1;
                button.textContent = isDay ? String(date.getDate()) : shortMonth.format(date);
                button.setAttribute("aria-label", (isDay ? namedDate : longMonth).format(date));
                if (key === today) button.setAttribute("aria-current", "date");
                if (isDay && date.getMonth() !== cursor.getMonth()) button.dataset.outside = "";
                button.disabled = !supported(date);
                cell.append(button);
                line.append(cell);
            }
            grid.append(line);
        }
        if (focusChoice) grid.querySelector('button[tabindex="0"]').focus();
    }

    function browse(offset, focusChoice = false) {
        const target = addMonths(cursor, offset);
        if (!supported(target)) return;
        cursor = target;
        render(focusChoice);
    }

    trigger.addEventListener("click", () => {
        cursor = parseDate(selected);
        view = mode;
        render();
        trigger.setAttribute("aria-expanded", "true");
        dialog.showModal();
        grid.querySelector('button[tabindex="0"]').focus();
    });
    dialog.addEventListener("close", () => {
        trigger.setAttribute("aria-expanded", "false");
        trigger.focus();
    });
    dialog.querySelector(".calendar-close").addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", (event) => {
        if (event.target !== dialog) return;
        const box = dialog.getBoundingClientRect();
        if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
    });
    period.addEventListener("click", () => {
        view = "month";
        render(true);
    });
    prev.addEventListener("click", () => browse(view === "day" ? -1 : -12));
    next.addEventListener("click", () => browse(view === "day" ? 1 : 12));
    todayButton.addEventListener("click", () => choose(new Date()));
    grid.addEventListener("click", (event) => {
        const button = event.target.closest("[data-value]");
        if (!button) return;
        const date = parseDate(button.dataset.value);
        if (view === "month" && mode === "day") {
            cursor = addMonths(cursor, date.getMonth() - cursor.getMonth());
            view = "day";
            render(true);
            return;
        }
        choose(date);
    });
    grid.addEventListener("keydown", (event) => {
        const button = event.target.closest("[data-value]");
        if (!button || event.ctrlKey || event.metaKey || event.altKey) return;
        const current = parseDate(button.dataset.value);
        const isDay = view === "day";
        const columnCount = isDay ? 7 : 3;
        const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columnCount, ArrowDown: columnCount }[event.key];
        let target;

        if (step) target = isDay ? addDays(current, step) : addMonths(current, step);
        else if (event.key === "PageUp" || event.key === "PageDown") {
            const direction = event.key === "PageUp" ? -1 : 1;
            target = addMonths(current, direction * (isDay && !event.shiftKey ? 1 : 12));
        } else if (event.key === "Home" || event.key === "End") {
            const column = isDay ? (current.getDay() + 6) % 7 : current.getMonth() % columnCount;
            const offset = (event.key === "Home" ? 0 : columnCount - 1) - column;
            target = isDay ? addDays(current, offset) : addMonths(current, offset);
        }
        if (!target) return;
        event.preventDefault();
        if (!supported(target)) return;
        cursor = target;
        render(true);
    });

    return {
        get value() {
            return selected;
        },
        set value(nextValue) {
            selected = nextValue;
            updateTrigger();
        },
    };
}
