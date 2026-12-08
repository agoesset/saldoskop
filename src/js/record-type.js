const recordType = new URLSearchParams(location.search).get("type");

if (recordType === "income") {
    const categorySection = document.querySelector("#RecordCategory");

    if (categorySection) {
        const incomeCategories = [
            ["Salary", "briefcase-white.svg"],
            ["Freelance", "brush-white.svg"],
            ["Sales", "shop-white.svg"],
            ["Gifts", "gift-white.svg"],
            ["Rental Income", "building-3-white.svg"],
            ["Investments", "presention-chart-white.svg"],
        ];

        categorySection.querySelector("h2").textContent = "Income Category";
        categorySection.querySelectorAll('input[type="radio"]').forEach((input, index) => {
            const [name, icon] = incomeCategories[index];
            const card = input.parentElement;
            input.name = "category";
            input.value = name;
            input.setAttribute("aria-label", name);
            card.querySelector("p").textContent = name;
            card.querySelector("img").src = `assets/images/icons/${icon}`;
        });

        const typeField = document.createElement("input");
        typeField.type = "hidden";
        typeField.name = "type";
        typeField.value = recordType;
        categorySection.closest("form").append(typeField);
    }

    const expenseSubcategories = document.querySelector("#ChooseSubCategory");
    if (expenseSubcategories) {
        expenseSubcategories.remove();
        document.querySelectorAll('a[href="add-item-category.html"]').forEach((link) => {
            link.search = "type=income";
        });
    }
}
