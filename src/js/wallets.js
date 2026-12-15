import { readWallets, walletStorageKey, saveWallet, deleteWallet, WalletHasTransfersError } from "./wallet-store.ts";
import { user } from "./auth.ts";
import { transactionStorageKey } from "./transaction-store.ts";

const rupiah = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });

function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

function walletCard(wallet, editable = true) {
    const card = element(editable ? "a" : "div", `money-wallet money-wallet-${wallet.tone === "yellow" ? "yellow" : "blue"}`);
    const balance = Number.isSafeInteger(wallet.balance) ? rupiah.format(wallet.balance) : "—";
    if (editable) {
        card.href = `/wallets/edit?${new URLSearchParams({ id: wallet.id })}`;
        card.setAttribute("aria-label", `Edit dompet ${wallet.name}, saldo ${balance}`);
    }
    const header = element("div", "money-wallet-name");
    const mark = element("span", "wallet-card-icon");
    mark.setAttribute("aria-hidden", "true");
    header.append(element("span", "wallet-card-name", wallet.name), mark);

    const details = element("div", "wallet-card-details");
    details.append(
        element("span", "wallet-card-label", "Saldo"),
        element("strong", "wallet-card-balance", balance),
    );
    if (wallet.owner) details.append(element("small", "wallet-card-owner", wallet.owner));
    card.append(header, details);
    return card;
}

function renderWallets(list, addCard) {
    let wallets;
    try {
        wallets = readWallets();
    } catch {
        list.replaceChildren(element("p", "wallet-error", "Dompet tidak dapat dimuat. Muat ulang halaman untuk mencoba lagi."));
        return;
    }
    list.replaceChildren(...wallets.map((wallet) => walletCard(wallet)));
    if (wallets.length) {
        if (addCard) list.append(addCard);
    } else {
        const empty = element("div", "money-empty");
        const description = element("div");
        const add = element("a", "money-text-link", "Tambah dompet");
        add.href = "/wallets/new";
        description.append(
            element("h3", "", "Belum ada dompet"),
            element("p", "", "Tambahkan dompet untuk mencatat saldonya."),
            add,
        );
        empty.append(description);
        list.append(empty);
    }
}

function initList(list, addCard) {
    const render = () => renderWallets(list, addCard);
    render();
    window.addEventListener("storage", (event) => {
        if (event.key === walletStorageKey || event.key === transactionStorageKey || event.key === null) render();
    });
    window.addEventListener("pageshow", (event) => {
        if (event.persisted) render();
    });
}

function initWalletForm(form) {
    const pageError = document.querySelector("#wallet-page-error");
    const error = document.querySelector("#wallet-error");
    const preview = document.querySelector("#wallet-preview");
    const { walletName, balance, accountName } = form.elements;
    const editing = form.dataset.mode === "edit";
    const id = new URLSearchParams(location.search).get("id");
    let original;

    try {
        if (editing) original = readWallets().find((wallet) => wallet.id === id);
    } catch {
        pageError.textContent = "Dompet tidak dapat dimuat. Muat ulang halaman untuk mencoba lagi.";
        pageError.hidden = false;
        form.hidden = true;
        return;
    }
    if (editing && !original) {
        pageError.textContent = "Dompet tidak ditemukan. Pilih dompet dari daftar untuk mengeditnya.";
        pageError.hidden = false;
        form.hidden = true;
        return;
    }
    walletName.value = original?.name ?? "";
    balance.value = original?.startingBalance ?? 0;
    accountName.value = original?.owner ?? "";
    if (user || !original || original.openingBalance !== undefined || original.startingBalance !== original.balance) {
        form.querySelector('label[for="BalanceInput"]').textContent = "Saldo awal";
    }
    const submit = form.querySelector('button[type="submit"]');
    let pending = false;
    if (editing) {
        const remove = document.querySelector("#delete-wallet");
        const dialog = document.querySelector("#delete-wallet-dialog");
        const cancel = document.querySelector("#cancel-delete-wallet");
        const confirm = document.querySelector("#confirm-delete-wallet");
        const removeError = document.querySelector("#delete-wallet-error");
        remove.hidden = false;
        remove.addEventListener("click", () => {
            if (pending) return;
            removeError.hidden = true;
            dialog.showModal();
        });
        cancel.addEventListener("click", () => dialog.close());
        dialog.addEventListener("cancel", (event) => { if (confirm.disabled) event.preventDefault(); });
        confirm.addEventListener("click", async () => {
            confirm.disabled = true;
            cancel.disabled = true;
            try {
                await deleteWallet(id);
                location.replace("/wallets?deleted=1");
            } catch (error) {
                removeError.textContent = error instanceof WalletHasTransfersError
                    ? "Dompet ini masih dipakai dalam transfer. Ubah atau hapus transfernya di Riwayat terlebih dulu."
                    : "Dompet belum dihapus. Coba lagi.";
                removeError.hidden = false;
                confirm.disabled = false;
                cancel.disabled = false;
            }
        });
    }

    const mascot = element("img", "wallet-preview-mascot");
    mascot.src = "/assets/images/illustrations/saldoskop-dompet.webp";
    mascot.alt = "";
    mascot.width = 320;
    mascot.height = 320;

    function draft() {
        return {
            name: walletName.value.trim(),
            balance: /^-?[0-9]+$/.test(balance.value) ? Number(balance.value) : null,
            owner: accountName.value.trim(),
            tone: original?.tone ?? "blue",
        };
    }

    function renderPreview() {
        const wallet = draft();
        const starting = original?.startingBalance ?? 0;
        const movements = (original?.balance ?? 0) - starting;
        const total = wallet.balance === null ? null : wallet.balance + movements;
        const card = walletCard({ ...wallet, balance: total, name: wallet.name || "Nama dompet" }, false);
        card.append(mascot);
        preview.replaceChildren(card);
    }

    function showError(message, field) {
        error.textContent = message;
        error.hidden = false;
        if (field) {
            field.setAttribute("aria-invalid", "true");
            field.focus();
        }
    }

    form.addEventListener("input", (event) => {
        error.hidden = true;
        event.target.removeAttribute("aria-invalid");
        renderPreview();
    });

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (pending) return;
        const wallet = draft();
        if (!wallet.name) {
            showError("Masukkan nama dompet.", walletName);
            return;
        }
        if (!Number.isSafeInteger(wallet.balance)) {
            showError("Masukkan saldo dalam rupiah tanpa desimal.", balance);
            return;
        }
        pending = true;
        submit.disabled = true;
        try {
            await saveWallet({ ...wallet, id: editing ? id : crypto.randomUUID() }, editing);
            location.href = "/wallets?saved=1";
        } catch {
            showError("Dompet belum tersimpan. Coba lagi.");
            pending = false;
            submit.disabled = false;
        }
    });
    renderPreview();
    submit.disabled = false;
    form.inert = false;
}

const homeWallets = document.querySelector("#HomeWallets");
const walletList = document.querySelector("#ListWallets");
const walletForm = document.querySelector("#wallet-form");
if (homeWallets) initList(homeWallets, homeWallets.querySelector(".money-wallet-add"));
if (walletList) {
    initList(walletList);
    const url = new URL(location.href);
    if ((url.searchParams.has("saved") || url.searchParams.has("deleted")) && !walletList.querySelector(".wallet-error")) {
        const status = document.querySelector("#wallet-list-status");
        status.textContent = url.searchParams.has("deleted") ? "Dompet dihapus." : "Dompet tersimpan.";
        status.hidden = false;
        url.searchParams.delete("saved");
        url.searchParams.delete("deleted");
        history.replaceState(null, "", url);
    }
}
if (walletForm) initWalletForm(walletForm);
