import { recordCategories, categoryLabels } from "./record-categories.js";
import "./navigation.js";

const template = document.querySelector("#CategoryLink");
for (const list of document.querySelectorAll("#CategoryOverview [data-type]")) {
    const type = list.dataset.type;
    for (const [name, icon] of recordCategories[type]) {
        const item = template.content.cloneNode(true);
        const params = new URLSearchParams({ type, category: name });
        item.querySelector("a").href = `/transactions?${params}`;
        item.querySelector("img").src = `/assets/images/icons/${icon}`;
        item.querySelector("span").textContent = categoryLabels[name];
        list.append(item);
    }
}
