import { signOut, user } from "./auth.ts";

if (user) {
    const name = [user.user_metadata?.full_name, user.user_metadata?.name, user.email]
        .find((value) => typeof value === "string" && value.trim())?.trim() ?? "Akun Google";
    const initials = name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
    document.querySelector("#profile-name").textContent = name;
    document.querySelector("#profile-account-label").textContent = user.email || "Akun Google";
    document.querySelector("#profile-avatar").textContent = initials;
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
}
