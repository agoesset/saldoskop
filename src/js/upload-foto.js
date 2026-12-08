document.addEventListener("DOMContentLoaded", function () {
    const fileInput = document.getElementById("File");
    const photoPreview = document.getElementById("Photo");
    const addButton = document.getElementById("Add");
    const removeButton = document.getElementById("Remove");
    const addPhotoSection = document.getElementById("AddPhoto");

    // Event: Klik tombol "Add Photo" untuk membuka file input
    addButton.addEventListener("click", () => fileInput.click());

    // Event: Saat file dipilih
    fileInput.addEventListener("change", function () {
        const file = this.files[0];

        if (file) {
            const reader = new FileReader();
            reader.onload = function (e) {
                photoPreview.src = e.target.result; // Set gambar preview
                addPhotoSection.classList.add("filled"); // Tambah class untuk memunculkan tombol REMOVE
            };
            reader.readAsDataURL(file);
        }
    });

    // Event: Klik tombol "REMOVE"
    removeButton.addEventListener("click", function () {
        fileInput.value = ""; // Reset input file
        photoPreview.src = "#"; // Kembalikan src ke default
        addPhotoSection.classList.remove("filled"); // Hapus class filled agar tombol REMOVE disembunyikan
    });
});
