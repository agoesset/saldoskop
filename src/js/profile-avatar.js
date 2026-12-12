import { accountClient, user } from "./auth.ts";

export const profileName = user
    ? [user.user_metadata?.full_name, user.user_metadata?.name, user.email]
        .find((value) => typeof value === "string" && value.trim())?.trim() ?? "Akun Google"
    : "Tamu";

const initials = profileName.split(/\s+/).slice(0, 2)
    .map((part) => Array.from(part)[0]).join("").toUpperCase();
const holders = [...document.querySelectorAll("[data-profile-avatar]")];
const guestKey = "saldoskop.profile-avatar.v1";
const bucket = accountClient?.storage.from("profile-avatars");
const avatarPath = user ? `${user.id}/avatar.webp` : null;
const fileTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const maxFileSize = 10 * 1024 * 1024;
const avatarSize = 256;
const webpPrefix = "data:image/webp;base64,";

const controls = document.querySelector("[data-profile-photo-controls]");
const input = controls?.querySelector('input[type="file"]');
const choose = controls?.querySelector("[data-change-photo]");
const remove = controls?.querySelector("[data-remove-photo]");
const status = controls?.querySelector('[role="status"]');
let customPhoto = null;
let revision = 0;
let currentRender = 0;
let saving = false;

function googleAvatar() {
    for (const value of [user?.user_metadata?.avatar_url, user?.user_metadata?.picture]) {
        if (typeof value !== "string" || !URL.canParse(value)) continue;
        const url = new URL(value);
        if (url.protocol === "https:" && !url.username && !url.password
            && (url.hostname === "googleusercontent.com" || url.hostname.endsWith(".googleusercontent.com"))) {
            return url.href;
        }
    }
    return null;
}

const googlePhoto = googleAvatar();

async function renderAvatar() {
    const render = ++currentRender;
    for (const source of [customPhoto, googlePhoto]) {
        if (!source) continue;
        const image = new Image();
        image.alt = "";
        image.referrerPolicy = "no-referrer";
        image.src = source;
        try {
            await image.decode();
            if (render === currentRender) holders.forEach((holder) => holder.replaceChildren(image.cloneNode()));
            return;
        } catch {
            if (render !== currentRender) return;
        }
    }
    if (render === currentRender) holders.forEach((holder) => holder.replaceChildren(initials));
}

function dataUrl(blob) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
    });
}

async function readCustomPhoto() {
    try {
        if (bucket) {
            const { data } = await bucket.download(avatarPath, {}, {
                cache: "no-store",
                signal: AbortSignal.timeout(8000),
            });
            return data?.type === "image/webp" ? await dataUrl(data) : null;
        }
        const source = localStorage.getItem(guestKey);
        return source?.startsWith(webpPrefix) ? source : null;
    } catch {
        return null;
    }
}

async function preparePhoto(file) {
    if (!fileTypes.has(file.type) || file.size > maxFileSize || !file.size) {
        throw new Error("Pilih foto JPG, PNG, atau WebP dengan ukuran maksimal 10 MB.");
    }
    const bitmap = await createImageBitmap(file).catch(() => null);
    if (!bitmap) throw new Error("Foto tidak bisa dibuka. Pilih gambar lain.");
    try {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = avatarSize;
        const context = canvas.getContext("2d");
        const side = Math.min(bitmap.width, bitmap.height);
        context.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2,
            side, side, 0, 0, avatarSize, avatarSize);
        const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/webp", 0.88));
        if (blob?.type !== "image/webp") throw new Error("Browser ini belum bisa menyiapkan foto.");
        return blob;
    } finally {
        bitmap.close();
    }
}

function updateControls() {
    if (!controls) return;
    choose.disabled = saving;
    remove.disabled = saving;
    remove.hidden = !customPhoto;
}

async function refreshPhoto() {
    if (saving) return;
    const request = ++revision;
    const source = await readCustomPhoto();
    if (request !== revision) return;
    customPhoto = source;
    updateControls();
    void renderAvatar();
}

async function changePhoto(change, message) {
    if (saving) return;
    saving = true;
    ++revision;
    updateControls();
    status.hidden = false;
    status.textContent = "Memperbarui foto…";
    try {
        customPhoto = await change();
        if (!customPhoto) holders.forEach((holder) => holder.replaceChildren(initials));
        void renderAvatar();
        status.textContent = message;
    } catch (error) {
        status.textContent = error instanceof Error ? error.message : "Foto belum diperbarui. Coba lagi.";
    } finally {
        saving = false;
        updateControls();
    }
}

if (controls) {
    choose.addEventListener("click", () => input.click());
    input.addEventListener("change", () => {
        const file = input.files[0];
        input.value = "";
        if (!file) return;
        void changePhoto(async () => {
            const blob = await preparePhoto(file);
            const source = await dataUrl(blob);
            if (bucket) {
                const { error } = await bucket.upload(avatarPath, blob, {
                    upsert: true,
                    contentType: "image/webp",
                    cacheControl: "0",
                });
                if (error) throw new Error("Foto belum tersimpan. Coba lagi.");
            } else {
                localStorage.setItem(guestKey, source);
            }
            return source;
        }, "Foto profil diperbarui.");
    });
    remove.addEventListener("click", () => {
        void changePhoto(async () => {
            if (bucket) {
                const { error } = await bucket.remove([avatarPath]);
                if (error) throw new Error("Foto unggahan belum terhapus. Coba lagi.");
            } else {
                localStorage.removeItem(guestKey);
            }
            return null;
        }, "Foto unggahan dihapus.");
    });
}

holders.forEach((holder) => holder.replaceChildren(initials));
void renderAvatar();
void refreshPhoto();
window.addEventListener("pageshow", (event) => {
    if (event.persisted) void refreshPhoto();
});
window.addEventListener("storage", (event) => {
    if (!bucket && (event.key === guestKey || event.key === null)) void refreshPhoto();
});
