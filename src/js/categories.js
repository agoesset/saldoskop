import { archiveCategory, CategoryInputError, categoryStorageKey, readCategories, saveCategory } from "./category-store.ts";
import { categoryIcons, categoryIconUrl, transactionTypeLabels } from "./record-categories.js";
import "./navigation.js";

const groups = [...document.querySelectorAll("#CategoryOverview [data-type]")];
const template = document.querySelector("#CategoryCard");
const loadError = document.querySelector("#category-load-error");
const status = document.querySelector("#category-status");
const editor = document.querySelector("#category-editor");
const form = document.querySelector("#category-form");
const fields = document.querySelector("#category-fields");
const iconPicker = document.querySelector("#category-icons");
const iconName = document.querySelector("#selected-category-icon");
const formError = document.querySelector("#category-form-error");
const saveButton = document.querySelector("#save-category");
const cancelButton = document.querySelector("#cancel-category");
const deleteButton = document.querySelector("#delete-category");
const deleteDialog = document.querySelector("#category-delete-dialog");
const cancelDelete = document.querySelector("#cancel-category-delete");
const confirmDelete = document.querySelector("#confirm-category-delete");
const deleteError = document.querySelector("#category-delete-error");
let editing;
let type;
let pending = false;

function showError(element, message = "") {
    element.textContent = message;
    element.hidden = !message;
}

function render() {
    let categories;
    try {
        categories = [...readCategories().values()].filter(({ archived }) => !archived);
        loadError.hidden = true;
    } catch {
        categories = [];
        loadError.hidden = false;
    }
    for (const group of groups) {
        const items = categories.filter((category) => category.type === group.dataset.type);
        const add = group.querySelector(".category-add");
        add.disabled = !loadError.hidden;
        group.querySelector(".category-empty").hidden = !loadError.hidden || items.length > 0;
        group.querySelector("ul").replaceChildren(...items.map((category) => {
            const item = template.content.cloneNode(true);
            const link = item.querySelector("a");
            link.href = `/transactions?${new URLSearchParams({ type: category.type, category: category.id })}`;
            link.querySelector("img").src = categoryIconUrl(category.icon);
            link.querySelector("span").textContent = category.name;
            const edit = item.querySelector(".category-edit");
            edit.dataset.id = category.id;
            edit.setAttribute("aria-label", `Edit kategori ${category.name}`);
            edit.onclick = () => openEditor(category.type, category);
            return item;
        }));
    }
}

for (const [file, label] of categoryIcons) {
    const option = document.createElement("label");
    option.title = label;
    const input = document.createElement("input");
    input.className = "sr-only";
    input.type = "radio";
    input.name = "icon";
    input.value = file;
    input.setAttribute("aria-label", label);
    const icon = new Image(24, 24);
    icon.src = categoryIconUrl(file);
    icon.alt = "";
    option.append(input, icon);
    iconPicker.append(option);
}

function showSelectedIcon() {
    iconName.textContent = categoryIcons.get(form.elements.icon.value);
}

function openEditor(categoryType, category) {
    type = categoryType;
    editing = category;
    showError(formError);
    form.elements.name.value = category?.name ?? "";
    const fallback = categoryType === "income" ? "dollar-circle-white.svg" : "note-white.svg";
    form.elements.icon.value = categoryIcons.has(category?.icon) ? category.icon : fallback;
    showSelectedIcon();
    document.querySelector("#category-editor-title").textContent =
        `${category ? "Edit" : "Tambah"} kategori ${transactionTypeLabels[type].toLowerCase()}`;
    deleteButton.hidden = !category;
    editor.showModal();
}

function updatePending(value) {
    pending = value;
    for (const control of [fields, saveButton, cancelButton, deleteButton, confirmDelete, cancelDelete]) control.disabled = value;
}

function finishEdit(message, id) {
    editor.close();
    render();
    status.textContent = message;
    const group = groups.find((section) => section.dataset.type === type);
    const edit = [...group.querySelectorAll(".category-edit")].find((button) => button.dataset.id === id);
    (edit ?? group.querySelector(".category-add")).focus();
}

for (const group of groups) {
    group.querySelector(".category-add").onclick = () => openEditor(group.dataset.type);
}
document.querySelector("#retry-categories").onclick = () => location.reload();
iconPicker.onchange = showSelectedIcon;
cancelButton.onclick = () => editor.close();
cancelDelete.onclick = () => deleteDialog.close();
for (const dialog of [editor, deleteDialog]) {
    dialog.oncancel = (event) => { if (pending) event.preventDefault(); };
}

form.onsubmit = async (event) => {
    event.preventDefault();
    if (pending) return;
    showError(formError);
    updatePending(true);
    try {
        const saved = await saveCategory({ type, name: form.elements.name.value, icon: form.elements.icon.value }, editing?.id);
        finishEdit(`Kategori ${saved.name} disimpan.`, saved.id);
    } catch (error) {
        showError(formError, error instanceof CategoryInputError ? error.message : "Kategori belum tersimpan. Coba lagi.");
    } finally {
        updatePending(false);
        if (editor.open) form.elements.name.focus();
    }
};

deleteButton.onclick = () => {
    showError(deleteError);
    document.querySelector("#category-delete-copy").textContent =
        `“${editing.name}” akan dihapus dari pilihan kategori. Transaksi lama tetap memakai kategori ini.`;
    deleteDialog.showModal();
};
confirmDelete.onclick = async () => {
    updatePending(true);
    showError(deleteError);
    try {
        await archiveCategory(editing.id);
        deleteDialog.close();
        finishEdit(`Kategori ${editing.name} dihapus.`);
    } catch (error) {
        showError(deleteError, error instanceof CategoryInputError ? error.message : "Kategori belum dihapus. Coba lagi.");
    } finally {
        updatePending(false);
        if (deleteDialog.open) confirmDelete.focus();
    }
};

window.addEventListener("storage", (event) => {
    if (event.key === categoryStorageKey || event.key === null) render();
});
window.addEventListener("pageshow", (event) => { if (event.persisted) render(); });
render();
