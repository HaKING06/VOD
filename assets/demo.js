const preview = document.querySelector(".preview");
const slider = document.querySelector("#demo");
const output = document.querySelector("#demo-rate");
const mode = document.querySelector("#demo-mode");
const boost = document.querySelector("#demo-boost");
const presets = [...document.querySelectorAll("[data-rate]")];
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const format = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
let boosted = false;

function render() {
    const rate = boosted ? 2 : Number(slider.value);
    const fraction = (rate - Number(slider.min)) / (Number(slider.max) - Number(slider.min));
    preview.style.setProperty("--needle-angle", (fraction * 270 - 135) + "deg");
    preview.style.setProperty("--meter", (fraction * 270) + "deg");
    output.value = format.format(rate) + "×";
    mode.textContent = boosted ? "Geçici hız" : "Oynatma hızı";
    boost.setAttribute("aria-pressed", String(boosted));
    for (const button of presets) {
        button.setAttribute("aria-pressed", String(Number(slider.value) === Number(button.dataset.rate)));
    }
}

function setBoost(value) {
    if (boosted === value) return;
    boosted = value;
    render();
}

slider.addEventListener("input", render);
for (const button of presets) {
    button.addEventListener("click", () => {
        slider.value = button.dataset.rate;
        render();
    });
}

boost.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) return;
    boost.setPointerCapture(event.pointerId);
    setBoost(true);
});
for (const event of ["pointerup", "pointercancel", "lostpointercapture", "blur"]) {
    boost.addEventListener(event, () => setBoost(false));
}
for (const [event, value] of [["keydown", true], ["keyup", false]]) {
    boost.addEventListener(event, key => {
        if (key.code !== "Space" && key.key !== "Enter") return;
        key.preventDefault();
        setBoost(value);
    });
}
window.addEventListener("blur", () => setBoost(false));
render();

if (!motion.matches) {
    preview.animate(
        [{ opacity: 0, transform: "translateY(20px) scale(.96)" }, { opacity: 1, transform: "none" }],
        { duration: 780, easing: "cubic-bezier(.16,1,.3,1)" }
    );
    preview.querySelector(".dial-ticks").animate(
        [{ transform: "rotate(-65deg) scale(.92)", opacity: .25 }, { transform: "none", opacity: 1 }],
        { duration: 1100, easing: "cubic-bezier(.16,1,.3,1)" }
    );
}

const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        if (motion.matches) continue;
        [...entry.target.querySelectorAll("article")].forEach((card, index) => {
            card.animate([{ opacity: .5, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }],
                { duration: 480, delay: index * 70, easing: "cubic-bezier(.16,1,.3,1)" });
        });
    }
}, { threshold: .18 });
document.querySelectorAll("[data-reveal]").forEach(section => observer.observe(section));

if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
    let frame = 0;
    preview.addEventListener("pointermove", event => {
        if (motion.matches) return;
        cancelAnimationFrame(frame);
        const { clientX, clientY } = event;
        frame = requestAnimationFrame(() => {
            const rect = preview.getBoundingClientRect();
            preview.style.setProperty("--light-x", (clientX - rect.left) + "px");
            preview.style.setProperty("--light-y", (clientY - rect.top) + "px");
        });
    });
    preview.addEventListener("pointerleave", () => {
        cancelAnimationFrame(frame);
        preview.style.removeProperty("--light-x");
        preview.style.removeProperty("--light-y");
    });
}
