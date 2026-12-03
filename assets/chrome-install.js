for (const link of document.querySelectorAll("[data-chrome-download]")) {
    link.addEventListener("click", event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        const download = document.createElement("a");
        download.href = link.dataset.chromeDownload;
        download.download = "";
        document.body.append(download);
        download.click();
        download.remove();
        const guide = new URL(link.href);
        guide.searchParams.set("indirme", "1");
        setTimeout(() => location.assign(guide), 150);
    });
}

const notice = document.querySelector("#download-status");
if (notice && new URLSearchParams(location.search).get("indirme") === "1") {
    notice.hidden = false;
}

const copyButton = document.querySelector("#copy-chrome-address");
copyButton?.addEventListener("click", async () => {
    const address = document.querySelector("#chrome-address");
    const status = document.querySelector("#copy-status");
    try {
        await navigator.clipboard.writeText(address.value);
        status.textContent = "Adres kopyalandı.";
    } catch {
        address.focus();
        address.select();
        status.textContent = "Adres seçildi. Ctrl+C veya ⌘C ile kopyala.";
    }
});
