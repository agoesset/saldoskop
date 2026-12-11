const gallery = document.querySelector(".landing-gallery");
const track = gallery.querySelector(".landing-gallery-track");
const slides = [...track.children];
const controls = gallery.querySelector(".landing-gallery-controls");
const previous = controls.querySelector('[data-gallery-step="-1"]');
const next = controls.querySelector('[data-gallery-step="1"]');
const dots = gallery.querySelector(".landing-gallery-dots");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
let positions = [];

function currentPosition() {
    return positions.reduce((nearest, position, index) => (
        Math.abs(track.scrollLeft - position) < Math.abs(track.scrollLeft - positions[nearest])
            ? index
            : nearest
    ), 0);
}

function updateControls() {
    const current = currentPosition();
    previous.disabled = current === 0;
    next.disabled = current === positions.length - 1;
    for (const [index, dot] of [...dots.children].entries()) {
        dot.setAttribute("aria-current", String(index === current));
    }
}

function scrollToPosition(index) {
    if (index < 0 || index >= positions.length) return;
    track.scrollTo({ left: positions[index], behavior: reducedMotion.matches ? "auto" : "smooth" });
}

function measure() {
    const end = track.scrollWidth - track.clientWidth;
    const start = slides[0].offsetLeft;
    positions = [...new Set(slides.map((slide) => Math.min(slide.offsetLeft - start, end)))];
    controls.hidden = positions.length < 2;
    dots.hidden = controls.hidden;
    dots.replaceChildren(...positions.map((_, index) => {
        const button = document.createElement("button");
        button.type = "button";
        button.setAttribute("aria-label", `Tampilan ${index + 1} dari ${positions.length}`);
        button.setAttribute("aria-controls", track.id);
        button.addEventListener("click", () => scrollToPosition(index));
        return button;
    }));
    updateControls();
}

previous.addEventListener("click", () => scrollToPosition(currentPosition() - 1));
next.addEventListener("click", () => scrollToPosition(currentPosition() + 1));
track.addEventListener("scroll", updateControls, { passive: true });
track.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    scrollToPosition(currentPosition() + (event.key === "ArrowRight" ? 1 : -1));
});

track.dataset.enhanced = "";
new ResizeObserver(measure).observe(track);
