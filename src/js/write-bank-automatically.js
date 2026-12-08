// JavaScript for real-time preview
document.addEventListener("DOMContentLoaded", function () {
    // Get input fields
    const walletNameInput = document.getElementById("WalletNameInput");
    const accountNameInput = document.getElementById("AccountNameInput");
    const balanceInput = document.getElementById("BalanceInput");

    // Get preview elements
    const walletNamePreview = document.getElementById("PreviewWalletName");
    const accountNamePreview = document.getElementById("PreviewAccountName");
    const balancePreview = document.getElementById("PreviewBalance");

    // Add input event listeners
    walletNameInput.addEventListener("input", function () {
        walletNamePreview.textContent = this.value || "N/A";
    });
    accountNameInput.addEventListener("input", function () {
        accountNamePreview.textContent = this.value || "N/A";
    });

    balanceInput.addEventListener("input", function () {
        // Mengambil nilai input dan mengonversinya menjadi angka
        const amount = Number(balanceInput.value);
        // Format angka menggunakan toLocaleString dengan opsi currency USD
        balancePreview.textContent = amount.toLocaleString("en-US", {
            style: "currency",
            currency: "USD",
            minimumFractionDigits: 0, // tidak menampilkan digit desimal
            maximumFractionDigits: 0, // tidak menampilkan digit desimal
        });
    });
});
