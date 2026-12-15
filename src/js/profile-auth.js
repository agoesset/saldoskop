import { signOut, user } from "./auth.ts";
import { profileName } from "./profile-avatar.js";
import { bindExcelExport } from "./excel-export-controls.js";

if (user) {
    document.querySelector("#profile-name").textContent = profileName;
    document.querySelector("#profile-account-label").textContent = user.email || "Akun Google";
    document.querySelector("#profile-sign-in").hidden = true;
    const button = document.querySelector("#profile-sign-out");
    button.hidden = false;
    button.addEventListener("click", async () => {
        button.disabled = true;
        try {
            await signOut();
        } catch {
            const status = document.querySelector("#profile-auth-status");
            status.textContent = "Belum bisa keluar. Coba lagi.";
            status.hidden = false;
            button.disabled = false;
        }
    });
} else {
    const guestData = document.querySelector("#guest-data");
    if (guestData) {
        guestData.hidden = false;
        bindExcelExport(guestData);
    }
}
