const slider = document.querySelector("#demo");
const output = document.querySelector("#demo-rate");
const update = () => output.value = Number(slider.value).toLocaleString("tr-TR", { minimumFractionDigits: 2 }) + "×";
slider.addEventListener("input", update);
for (const button of document.querySelectorAll("[data-rate]")) {
    button.addEventListener("click", () => {
        slider.value = button.dataset.rate;
        update();
    });
}
