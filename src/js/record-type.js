import { recordCategories, categoryLabels } from "./record-categories.js";
import "./navigation.js";

const recordParams = new URLSearchParams(location.search);
const transactionType = recordParams.get("type") === "income" ? "income" : "expense";
const selectedCategory = recordParams.get("category");
const categoryMatchesType = recordCategories[transactionType].some(([name]) => name === selectedCategory);

const categoryOverview = document.querySelector("#CategoryOverview");
if (categoryOverview) {
    const template = document.querySelector("#CategoryLink");
    categoryOverview.querySelectorAll("[data-type]").forEach((list) => {
        const type = list.dataset.type;
        recordCategories[type].forEach(([name, icon]) => {
            const item = template.content.cloneNode(true);
            const params = new URLSearchParams({ type, category: name });
            item.querySelector("a").href = `/transactions?${params}`;
            item.querySelector("img").src = `assets/images/icons/${icon}`;
            item.querySelector("span").textContent = categoryLabels[name];
            list.append(item);
        });
    });
}

const categorySection = document.querySelector("#RecordCategory");
if (categorySection) {
    const template = document.querySelector("#CategoryOption");
    const options = document.querySelector("#CategoryOptions");

    categorySection.querySelector("h2").textContent = transactionType === "income"
        ? "Income Category"
        : "Expense Category";
    categorySection.querySelector('[name="type"]').value = transactionType;
    recordCategories[transactionType].forEach(([name, icon]) => {
        const card = template.content.cloneNode(true);
        const input = card.querySelector("input");
        input.value = name;
        input.checked = name === selectedCategory;
        card.querySelector("img").src = `assets/images/icons/${icon}`;
        card.querySelector("span:last-child").textContent = name;
        options.append(card);
    });
}

const categorySummary = document.querySelector("#SelectedCategory");
if (categorySummary) {
    if (categoryMatchesType) {
        categorySummary.textContent = `Category: ${selectedCategory}`;
        categorySummary.classList.remove("hidden");
    }

    if (transactionType === "income") {
        document.querySelector("#ChooseSubCategory").remove();
    }

    document.querySelectorAll('a[href="/add-item-category"]').forEach((link) => {
        link.search = recordParams.toString();
    });
}

const recordDetails = document.querySelector("#ListDetails");
if (recordDetails && categoryMatchesType && recordParams.has("name")) {
    const fields = {
        name: recordParams.get("name"),
        amount: recordParams.get("amount"),
        type: transactionType === "income" ? "Income" : "Expense",
        category: selectedCategory,
        date: recordParams.get("date"),
    };
    document.querySelector("#Photo").classList.add("hidden");
    recordDetails.querySelectorAll("hr").forEach((divider) => divider.classList.add("hidden"));
    recordDetails.querySelectorAll(".list").forEach((row) => {
        const value = fields[row.dataset.field];
        row.classList.toggle("hidden", !value);
        if (value) {
            row.querySelector("p").textContent = value;
        }
    });
    const back = document.querySelector("#detail-back");
    back.search = new URLSearchParams({ type: transactionType, category: selectedCategory });
}
