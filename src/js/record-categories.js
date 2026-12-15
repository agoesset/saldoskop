export const defaultCategories = {
    income: [
        ["Salary", "Gaji", "briefcase-white.svg"],
        ["Freelance", "Freelance", "brush-white.svg"],
        ["Sales", "Penjualan", "shop-white.svg"],
        ["Gifts", "Hadiah", "gift-white.svg"],
        ["Rental Income", "Pendapatan sewa", "building-3-white.svg"],
        ["Investments", "Investasi", "presention-chart-white.svg"],
        ["Awards", "Penghargaan", "award-white.svg"],
    ],
    expense: [
        ["Food & Dining", "Makan & minum", "coffee-white.svg"],
        ["Transportation", "Transportasi", "car-white.svg"],
        ["Shopping", "Belanja", "shopping-bag-white.svg"],
        ["Entertainment", "Hiburan", "video-play-white.svg"],
        ["Housing", "Tempat tinggal", "building-3-white.svg"],
        ["Business", "Bisnis", "presention-chart-white.svg"],
    ],
};

export const recordCategories = {
    income: defaultCategories.income.map(([id, , icon]) => [id, icon]),
    expense: defaultCategories.expense.map(([id, , icon]) => [id, icon]),
};

export const categoryLabels = Object.fromEntries(
    [...defaultCategories.income, ...defaultCategories.expense].map(([id, name]) => [id, name]),
);

export const categoryIcons = new Map([
    ["note-white.svg", "Catatan"],
    ["briefcase-white.svg", "Pekerjaan"],
    ["brush-white.svg", "Kreatif"],
    ["shop-white.svg", "Toko"],
    ["gift-white.svg", "Hadiah"],
    ["building-3-white.svg", "Properti"],
    ["presention-chart-white.svg", "Investasi"],
    ["award-white.svg", "Penghargaan"],
    ["coffee-white.svg", "Makan & minum"],
    ["car-white.svg", "Transportasi"],
    ["shopping-bag-white.svg", "Belanja"],
    ["video-play-white.svg", "Hiburan"],
    ["dollar-circle-white.svg", "Uang"],
    ["cards-white.svg", "Dompet"],
    ["category-health-white.svg", "Kesehatan"],
    ["category-education-white.svg", "Pendidikan"],
    ["category-bolt-white.svg", "Listrik"],
    ["category-wifi-white.svg", "Internet"],
    ["category-plane-white.svg", "Perjalanan"],
    ["category-paw-white.svg", "Hewan peliharaan"],
]);

export function categoryIconUrl(icon) {
    return `/assets/images/icons/${categoryIcons.has(icon) ? icon : "note-white.svg"}`;
}

export const transactionTypeLabels = { expense: "Pengeluaran", income: "Pemasukan", transfer: "Transfer" };
