export function attachDropdown(trigger, {
    label,
    placeholder = label,
    options = [],
    value = "",
    required = false,
    onSelect,
}) {
    const caption = document.createElement("span");
    const listbox = document.createElement("div");
    listbox.id = `${trigger.id}-options`;
    listbox.className = "money-dropdown-menu";
    listbox.hidden = true;
    listbox.setAttribute("role", "listbox");
    listbox.setAttribute("aria-label", label);
    document.body.append(listbox);
    trigger.classList.add("money-dropdown");
    trigger.replaceChildren(caption);
    trigger.setAttribute("role", "combobox");
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-controls", listbox.id);
    trigger.setAttribute("aria-expanded", "false");
    if (required) trigger.setAttribute("aria-required", "true");

    let choices = [];
    let selected = "";
    let activeIndex = -1;
    let typed = "";
    let typedAt = 0;

    function syncValue(next) {
        const choice = choices.find((item) => item.value === next);
        const text = choice?.label ?? placeholder;
        selected = choice?.value ?? "";
        caption.textContent = text;
        trigger.setAttribute("aria-label", text === label ? label : `${label}, ${text}`);
        trigger.title = text;
    }

    function makeOption(choice, index) {
        const option = document.createElement("div");
        option.id = `${listbox.id}-${index}`;
        option.dataset.index = index;
        option.className = "money-dropdown-option";
        option.setAttribute("role", "option");
        option.setAttribute("aria-selected", String(choice.value === selected));

        if (choice.icon) {
            const icon = document.createElement("img");
            icon.src = choice.icon;
            icon.alt = "";
            option.append(icon);
        }
        const name = document.createElement("span");
        name.textContent = choice.label;
        option.append(name);
        return option;
    }

    function positionListbox() {
        if (listbox.hidden) return;
        const gap = 6;
        const gutter = 12;
        const bounds = trigger.getBoundingClientRect();
        const viewport = document.documentElement;
        if (bounds.bottom <= 0 || bounds.top >= viewport.clientHeight) {
            close();
            return;
        }
        const width = Math.min(Math.max(bounds.width, 208), viewport.clientWidth - gutter * 2);
        const left = Math.min(Math.max(bounds.left, gutter), viewport.clientWidth - width - gutter);
        listbox.style.width = `${width}px`;
        listbox.style.left = `${left}px`;
        const below = viewport.clientHeight - bounds.bottom - gap - gutter;
        const above = bounds.top - gap - gutter;
        const desiredHeight = Math.min(280, listbox.scrollHeight + 2);
        const opensBelow = below >= desiredHeight || below >= above;
        listbox.style.maxHeight = `${Math.max(0, Math.min(desiredHeight, opensBelow ? below : above))}px`;
        listbox.style.top = `${opensBelow ? bounds.bottom + gap : bounds.top - gap - listbox.offsetHeight}px`;
    }

    function highlight(index, scroll = true) {
        const previous = listbox.children[activeIndex];
        if (previous) previous.removeAttribute("data-active");
        activeIndex = Math.min(Math.max(0, index), choices.length - 1);
        const option = listbox.children[activeIndex];
        if (!option) return;
        option.dataset.active = "";
        trigger.setAttribute("aria-activedescendant", option.id);
        if (scroll) option.scrollIntoView({ block: "nearest" });
    }

    function open(index) {
        if (!choices.length) return;
        listbox.replaceChildren(...choices.map(makeOption));
        listbox.hidden = false;
        trigger.setAttribute("aria-expanded", "true");
        positionListbox();
        if (!listbox.hidden) highlight(index ?? choices.findIndex((item) => item.value === selected));
    }

    function close() {
        listbox.hidden = true;
        trigger.setAttribute("aria-expanded", "false");
        trigger.removeAttribute("aria-activedescendant");
        activeIndex = -1;
        typed = "";
    }

    function choose(index) {
        const choice = choices[index];
        if (!choice) return;
        syncValue(choice.value);
        close();
        trigger.focus();
        onSelect?.(selected);
    }

    trigger.addEventListener("click", () => {
        if (listbox.hidden) open();
        else close();
    });

    trigger.addEventListener("keydown", (event) => {
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        const key = event.key;
        if (key === "Escape" || key === "Tab") {
            if (listbox.hidden) return;
            if (key === "Escape") event.preventDefault();
            close();
        } else if (key === "Enter" || key === " ") {
            event.preventDefault();
            if (listbox.hidden) open();
            else choose(activeIndex);
        } else if (["ArrowUp", "ArrowDown", "Home", "End"].includes(key)) {
            event.preventDefault();
            if (key === "Home" || key === "End") {
                const edge = key === "Home" ? 0 : choices.length - 1;
                if (listbox.hidden) open(edge);
                else highlight(edge);
            } else if (listbox.hidden) {
                open();
            } else {
                highlight(activeIndex + (key === "ArrowDown" ? 1 : -1));
            }
        } else if (key.length === 1 && key.trim()) {
            if (listbox.hidden) open();
            const character = key.toLocaleLowerCase("id-ID");
            const now = Date.now();
            typed = now - typedAt < 600 ? typed + character : character;
            typedAt = now;
            const query = [...typed].every((letter) => letter === character) ? character : typed;
            const order = [...choices.slice(activeIndex + 1), ...choices.slice(0, activeIndex + 1)];
            const match = order.find((item) => item.label.toLocaleLowerCase("id-ID").startsWith(query));
            if (match) highlight(choices.indexOf(match));
        }
    });

    listbox.addEventListener("click", (event) => {
        const option = event.target.closest("[data-index]");
        if (option) choose(Number(option.dataset.index));
    });
    document.addEventListener("pointerdown", (event) => {
        if (!listbox.hidden && !trigger.contains(event.target) && !listbox.contains(event.target)) close();
    });
    document.addEventListener("focusin", (event) => {
        if (!listbox.hidden && !trigger.contains(event.target) && !listbox.contains(event.target)) close();
    });
    window.addEventListener("resize", positionListbox);
    window.addEventListener("scroll", (event) => {
        if (!(event.target instanceof Node) || !listbox.contains(event.target)) positionListbox();
    }, true);

    function setOptions(nextOptions, nextValue = selected) {
        choices = nextOptions;
        syncValue(nextValue);
        if (!listbox.hidden) open();
    }

    setOptions(options, value);
    return {
        get value() {
            return selected;
        },
        set value(next) {
            syncValue(next);
        },
        setOptions,
    };
}
