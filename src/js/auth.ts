import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { Database } from "./database.types.ts";

const signInPage = new URL("/sign-in", location.origin);
const onSignInPage = location.pathname.replace(/\.html$/, "") === signInPage.pathname;
export const googleConfigured = Boolean(__SUPABASE_URL__ && __SUPABASE_PUBLISHABLE_KEY__);

let client: SupabaseClient<Database> | undefined;
let account: User | undefined;
let authFailed = false;
let leaving = false;

if (googleConfigured) {
    try {
        const { createClient } = await import("@supabase/supabase-js");
        client = createClient<Database>(__SUPABASE_URL__, __SUPABASE_PUBLISHABLE_KEY__, {
            auth: { flowType: "pkce", detectSessionInUrl: false },
        });
        const { data, error } = await client.auth.getSession();
        authFailed = Boolean(error);
        account = data?.session?.user;
    } catch {
        authFailed = true;
    }
}

export const user = account ?? null;
export const googleAvailable = Boolean(client);
export const authUnavailable = authFailed;
export const accountClient = user ? client : undefined;

// Existing browser data stays under the guest keys.
export function accountStorageKey(key: string) {
    return user ? `${key}.user.${user.id}` : key;
}

if (client && !onSignInPage) {
    client.auth.onAuthStateChange((_event, session) => {
        if (!leaving && (session?.user?.id ?? null) !== (user?.id ?? null)) location.reload();
    });
    window.addEventListener("pageshow", (event) => {
        if (event.persisted) location.reload();
    });
}

function authClient() {
    if (!client) throw new Error("Login Google belum tersedia.");
    return client.auth;
}

export async function googleProviderEnabled() {
    const url = new URL("/auth/v1/settings", __SUPABASE_URL__);
    const response = await fetch(url, {
        headers: { apikey: __SUPABASE_PUBLISHABLE_KEY__ },
        signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) throw new Error("Pengaturan login tidak tersedia.");
    const settings = await response.json();
    return settings.external?.google === true;
}

export async function startGoogleSignIn() {
    const { error } = await authClient().signInWithOAuth({
        provider: "google",
        options: { redirectTo: signInPage.href, queryParams: { prompt: "select_account" } },
    });
    if (error) throw error;
}

export async function completeGoogleSignIn(code: string) {
    const { data, error } = await authClient().exchangeCodeForSession(code);
    if (error || !data.session) throw error ?? new Error("Sesi Google tidak tersedia.");
}

export async function signOut() {
    leaving = true;
    try {
        const { error } = await authClient().signOut({ scope: "local" });
        if (error) throw error;
        location.replace(signInPage.href);
    } catch (error) {
        leaving = false;
        throw error;
    }
}
