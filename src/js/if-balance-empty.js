// Ambil semua elemen dengan class 'PreviewBalance'
const previewBalances = document.querySelectorAll(".preview-balance");

// Loop melalui setiap elemen dan format nilainya
previewBalances.forEach((element) => {
    let value = element.textContent.trim();
    let numericValue = parseFloat(value);

    // Jika tidak valid, set ke "$0", jika valid, format ke mata uang USD
    if (isNaN(numericValue)) {
        element.textContent = "$0";
    } else {
        element.textContent = numericValue.toLocaleString("en-US", {
            style: "currency",
            currency: "USD",
            minimumFractionDigits: 0,
            maximumFractionDigits: 0,
        });
    }
});
