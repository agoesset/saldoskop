const destinations = [
    { section: "home", label: "Beranda", href: "/home" },
    { section: "wallets", label: "Dompet", href: "/wallets" },
    { section: "add", label: "Tambah", href: "/transactions/new" },
    { section: "categories", label: "Kategori", href: "/categories" },
    { section: "transactions", label: "Transaksi", href: "/transactions" },
];

const nav = document.querySelector(".money-nav[data-section]");
if (nav) {
    const current = new URL(location.href);
    const surface = document.createElement("span");
    surface.className = "money-nav-surface mask-hole";
    surface.setAttribute("aria-hidden", "true");
    nav.replaceChildren(surface, ...destinations.map(({ section, label, href }) => {
        const link = document.createElement("a");
        link.href = href;
        link.dataset.destination = section;

        if (section === "add") {
            link.classList.add("money-nav-add");
            link.setAttribute("aria-label", "Tambah transaksi");
            const icon = document.createElement("img");
            icon.src = "/assets/images/icons/note-favorite-black-bg-yellow.svg";
            icon.alt = "";
            icon.width = 60;
            icon.height = 60;
            link.append(icon);
            return link;
        } else if (section === nav.dataset.section) {
            const destination = new URL(href, current);
            const exact = current.pathname.replace(/\.html$/, "") === destination.pathname;
            link.setAttribute("aria-current", exact ? "page" : "location");
        }

        const iconFrame = document.createElement("span");
        iconFrame.className = "money-nav-frame";
        iconFrame.setAttribute("aria-hidden", "true");
        const icon = document.createElement("span");
        icon.className = "money-nav-icon";
        iconFrame.append(icon);
        const text = document.createElement("span");
        text.textContent = label;
        link.append(iconFrame, text);
        return link;
    }));
    nav.hidden = false;
}
