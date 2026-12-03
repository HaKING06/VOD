const $ = id => document.getElementById(id);
const version = api.runtime.getManifest().version;
$("version").textContent = "v" + version;
const status = message => $("status").textContent = message;

async function render() {
    const items = await storage.get(null);
    const query = $("search").value.toLocaleLowerCase("tr");
    const entries = Object.entries(items).flatMap(([key, entry]) => {
        const path = key.startsWith(prefix) && vodPath(key.slice(prefix.length));
        if (!path || position(entry) < 5 || !Number.isFinite(position(entry))) return [];
        const title = entry.title || (path.split("/").length > 3 ? path.split("/")[1] : path.split("/").pop());
        return [{ path, title, entry }];
    }).sort((a, b) => (b.entry.updated || 0) - (a.entry.updated || 0));
    const list = $("history");
    list.replaceChildren();
    const seen = new Set();
    for (const { path, title, entry } of entries) {
        if (seen.has(path) || !(title + " " + path).toLocaleLowerCase("tr").includes(query)) continue;
        seen.add(path);
        const row = document.createElement("li");
        const link = document.createElement("a");
        link.href = "https://kick.com" + path;
        link.target = "_blank";
        link.rel = "noopener";
        link.textContent = title + " · " + timestamp(position(entry));
        if (entry.duration > 0) {
            const progress = document.createElement("progress");
            progress.max = entry.duration;
            progress.value = entry.time;
            progress.setAttribute("aria-label", "İzleme ilerlemesi");
            link.append(progress);
        }
        const remove = document.createElement("button");
        remove.textContent = "Sil";
        remove.setAttribute("aria-label", title + " kaydını sil");
        remove.onclick = () => storage.remove([prefix + path, prefix + path + "/"]).then(render).catch(() => status("Kayıt silinemedi."));
        row.append(link, remove);
        list.append(row);
    }
    if (!list.children.length) {
        const empty = document.createElement("li");
        empty.textContent = query ? "Eşleşen kayıt yok." : "Bir yayın tekrarı izlediğinde kaldığın yer burada görünür.";
        list.append(empty);
    }
}

const renderHistory = () => render().catch(() => status("Geçmiş okunamadı."));
$("search").oninput = renderHistory;
renderHistory();

const save = values => storage.set(values).catch(() => status("Ayar kaydedilemedi."));
storage.get(defaults).then(settings => {
    $("speed").value = speedValue(settings.speed);
    $("rate").textContent = speedLabel($("speed").value);
    $("speed").oninput = () => $("rate").textContent = speedLabel($("speed").value);
    $("speed").onchange = () => save({ speed: speedValue($("speed").value) });
    for (const key of ["resume", "boost"]) {
        $(key).checked = settings[key];
        $(key).onchange = () => save({ [key]: $(key).checked });
    }
    const keys = ["shortcutDown", "shortcutUp", "shortcut2x"];
    for (const key of keys) $(key).value = settings[key];
    document.querySelector("form").onsubmit = async event => {
        event.preventDefault();
        const values = keys.map(key => $(key).value.trim());
        if (values.some(value => !value || value === String.fromCharCode(92)) || new Set(values).size !== keys.length) {
            status("Üç farklı tuş seçin. Ters eğik çizgi hızı sıfırlar.");
            return;
        }
        try {
            await storage.set(Object.fromEntries(keys.map((key, index) => [key, values[index]])));
            status("Kısayollar kaydedildi.");
        } catch {
            status("Kısayollar kaydedilemedi.");
        }
    };
}).catch(() => status("Ayarlar okunamadı."));

async function checkUpdate() {
    const response = await fetch("https://vod.haking.tr/version.json", {
        cache: "no-cache", credentials: "omit", signal: AbortSignal.timeout(5000)
    });
    if (!response.ok) return;
    const latest = (await response.json()).version;
    if (typeof latest !== "string" || !/^\d+\.\d+\.\d+$/.test(latest)) return;
    const installed = version.split(".").map(Number);
    const difference = latest.split(".").map((part, index) => Number(part) - (installed[index] || 0));
    if ((difference.find(Boolean) || 0) > 0) {
        $("update").textContent = "Yeni sürüm " + latest + " · İndir ↗";
        $("update").hidden = false;
    }
}
checkUpdate().catch(() => {});
