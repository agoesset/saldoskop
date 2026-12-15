import { accountClient, accountStorageKey } from "./auth.ts";
import { readCloudRows } from "./cloud-rows.ts";
import type { Database } from "./database.types.ts";
import { categoryIcons, defaultCategories } from "./record-categories.js";

type CategoryRow = Database["public"]["Tables"]["categories"]["Row"];
type StoredCategory = Omit<CategoryRow, "user_id">;
type Category = Pick<StoredCategory, "id" | "type" | "name" | "icon" | "archived">;
type CategoryInput = Pick<Category, "type" | "name" | "icon">;

const fields = "id,type,name,icon,archived,created_at";
const client = accountClient;
export const categoryStorageKey = accountStorageKey("uang.categories.v1");
const defaults: Category[] = (["expense", "income"] as const).flatMap((type) =>
    defaultCategories[type].map(([id, name, icon]) => ({ id, type, name, icon, archived: false })));
let synced: StoredCategory[] | undefined;

if (client) {
    try {
        synced = await readCloudRows((from, to) => client.from("categories").select(fields)
            .order("id").range(from, to).abortSignal(AbortSignal.timeout(10_000)));
    } catch {
        console.warn("Kategori akun gagal dimuat.");
    }
}

function readStoredCategories(): StoredCategory[] {
    if (client) {
        if (!synced) throw new Error("Kategori akun gagal dimuat.");
        return synced;
    }
    const rows = JSON.parse(localStorage.getItem(categoryStorageKey) ?? "[]");
    if (!Array.isArray(rows)) throw new TypeError("Data kategori harus berupa daftar.");
    return rows;
}

function indexCategories(rows: StoredCategory[]) {
    const index = new Map(defaults.map((category) => [category.id, category]));
    for (const category of rows.toSorted((left, right) => right.created_at.localeCompare(left.created_at))) {
        index.set(category.id, category);
    }
    return index;
}

export function readCategories() {
    return indexCategories(readStoredCategories());
}

export function readCategoriesForDisplay() {
    try {
        return readCategories();
    } catch {
        return indexCategories([]);
    }
}

export class CategoryInputError extends Error {}

export function saveCategory(input: CategoryInput, id?: string) {
    return changeCategory((index) => {
        const original = id ? index.get(id) : undefined;
        if (id && (!original || original.archived)) throw new CategoryInputError("Kategori ini sudah tidak tersedia.");
        const name = input.name.trim();
        const type = original?.type ?? input.type;
        if (!name || name.length > 40) throw new CategoryInputError("Masukkan nama kategori dengan panjang maksimal 40 karakter.");
        if (!categoryIcons.has(input.icon)) throw new CategoryInputError("Pilih ikon kategori.");
        const normalized = name.toLocaleLowerCase("id-ID");
        const duplicate = [...index.values()].some((category) => !category.archived && category.type === type
            && category.id !== id && category.name.toLocaleLowerCase("id-ID") === normalized);
        if (duplicate) throw new CategoryInputError("Nama kategori ini sudah digunakan.");
        return { id: id ?? crypto.randomUUID(), type, name, icon: input.icon, archived: false };
    });
}

export function archiveCategory(id: string) {
    return changeCategory((index) => {
        const category = index.get(id);
        if (!category || category.archived) throw new CategoryInputError("Kategori ini sudah tidak tersedia.");
        return { ...category, archived: true };
    });
}

async function changeCategory(change: (index: Map<string, Category>) => Category) {
    const write = () => {
        const rows = readStoredCategories();
        return persistCategory(rows, change(indexCategories(rows)));
    };
    if (!client && navigator.locks) return navigator.locks.request(categoryStorageKey, write);
    return write();
}

async function persistCategory(rows: StoredCategory[], category: Category) {
    const existing = rows.find(({ id }) => id === category.id);
    const { id, type, name, icon, archived } = category;
    let saved: StoredCategory;
    if (client) {
        const query = existing
            ? client.from("categories").update(archived ? { archived: true } : { name, icon })
                .eq("id", id).eq("archived", false)
            : client.from("categories").insert({ id, type, name, icon, archived });
        const { data, error } = await query.select(fields).single();
        if (error?.code === "23505" || error?.code === "PGRST116") {
            throw new CategoryInputError("Kategori sudah berubah. Muat ulang halaman dan coba lagi.");
        }
        if (error || !data) throw new Error(error?.message ?? "Kategori belum tersimpan.");
        saved = data;
    } else {
        saved = { ...category, created_at: existing?.created_at ?? new Date().toISOString() };
    }
    const latest = synced ?? rows;
    const next = [...latest.filter((row) => row.id !== id), saved];
    if (client) synced = next;
    else localStorage.setItem(categoryStorageKey, JSON.stringify(next));
    return saved;
}
