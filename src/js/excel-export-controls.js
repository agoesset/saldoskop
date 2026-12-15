export function bindExcelExport(container) {
    const all = container.querySelector("[data-export-all]");
    const filtered = container.querySelector("[data-export-filtered]");
    const empty = container.querySelector("[data-export-empty]");
    const status = container.querySelector("[data-export-status]");
    let records;
    let pending = false;

    function updateControls() {
        all.disabled = pending;
        if (filtered) {
            filtered.disabled = pending || !records?.length;
            empty.hidden = records?.length !== 0;
        }
    }

    async function download(selection) {
        pending = true;
        updateControls();
        status.textContent = "Menyiapkan Excel…";
        try {
            const { exportExcel } = await import("./excel-export.js");
            await exportExcel(selection);
            status.textContent = "Unduhan Excel dimulai.";
        } catch {
            status.textContent = "Ekspor Excel gagal. Coba lagi.";
        } finally {
            pending = false;
            updateControls();
        }
    }

    all.addEventListener("click", () => download());
    filtered?.addEventListener("click", () => download(records));
    return (selection) => {
        records = selection;
        updateControls();
    };
}
