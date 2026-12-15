import { authUnavailable, completeGoogleSignIn, googleAvailable, googleConfigured, googleProviderEnabled, startGoogleSignIn, user } from "./auth.ts";
import { bindExcelExport } from "./excel-export-controls.js";

const button = document.querySelector("#google-login");
const status = document.querySelector("#auth-status");
const current = new URL(location.href);
const code = current.searchParams.get("code");
const callbackError = current.searchParams.has("error") || current.hash.includes("error=");
const guestData = document.querySelector("#guest-data");
if (!user) {
    bindExcelExport(guestData);
    guestData.hidden = Boolean(code && googleAvailable);
}

function message(text) {
    status.textContent = text;
    status.hidden = !text;
}

function clearCallback() {
    for (const parameter of ["code", "error", "error_code", "error_description", "flow_state"]) {
        current.searchParams.delete(parameter);
    }
    current.hash = "";
    history.replaceState(null, "", current);
}

if (code && googleAvailable) {
    message("Menyelesaikan login Google…");
    try {
        await completeGoogleSignIn(code);
        location.replace("/home");
    } catch {
        clearCallback();
        guestData.hidden = Boolean(user);
        message("Login Google gagal. Coba masuk lagi dari halaman ini.");
        button.disabled = false;
    }
} else if (user && !callbackError) {
    location.replace("/home");
} else {
    if (code || callbackError) {
        clearCallback();
        message("Login Google gagal. Coba masuk lagi dari halaman ini.");
    }
    if (!googleConfigured) {
        message("Login Google belum dikonfigurasi.");
    } else if (!googleAvailable || authUnavailable) {
        message("Layanan login Google tidak dapat dimuat. Coba lagi atau lanjut sebagai tamu.");
    } else {
        try {
            button.disabled = !(await googleProviderEnabled());
            if (button.disabled && !code && !callbackError) message("Login Google belum aktif. Lo masih bisa lanjut sebagai tamu.");
        } catch {
            message("Layanan login Google tidak dapat dimuat. Coba lagi atau lanjut sebagai tamu.");
        }
    }
}

button.addEventListener("click", async () => {
    button.disabled = true;
    message("Membuka Google…");
    try {
        await startGoogleSignIn();
    } catch {
        button.disabled = false;
        message("Google tidak dapat dibuka. Coba lagi.");
    }
});
window.addEventListener("pageshow", (event) => {
    if (event.persisted) location.reload();
});
