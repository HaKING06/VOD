(() => {
    let settings = { ...defaults };
    let active;
    let space;
    let loaded = false;

    storage.get(defaults).then(values => {
        settings = values;
        loaded = true;
        refresh();
    }).catch(console.warn);

    api.storage.onChanged.addListener((changes, area) => {
        if (area !== "local") return;
        for (const key of Object.keys(defaults)) {
            if (changes[key]) settings[key] = changes[key].newValue ?? defaults[key];
        }
        if (!settings.boost) release();
        if (active) apply(active);
    });

    function current(session) {
        return active === session && vodPath(location.pathname) === session.path &&
            session.video.isConnected && Number.isFinite(session.video.duration) && session.video.duration > 0;
    }

    function apply(session) {
        if (!current(session)) return;
        const rate = space?.boosted ? 2 : speedValue(settings.speed);
        if (session.video.playbackRate !== rate) session.video.playbackRate = rate;
        session.button.textContent = speedLabel(rate);
        session.output.textContent = speedLabel(speedValue(settings.speed));
        session.slider.value = speedValue(settings.speed);
        session.badge.hidden = !space?.boosted;
    }

    function selectSpeed(speed) {
        settings.speed = speedValue(speed);
        if (active) apply(active);
        storage.set({ speed: settings.speed }).catch(console.warn);
    }

    function save(session, force = false) {
        if (!current(session) || !session.ready || !settings.resume) return;
        const { video, key } = session;
        const time = video.currentTime;
        if (!video.ended && Math.abs(time - session.last) < (force ? .5 : 4)) return;
        if (time < 5 && session.last < 5) return;
        session.last = time;
        const title = document.title.replace(/\s*[|–-]\s*KICK\s*$/i, "").trim();
        const update = video.ended || time < 5 || video.duration - time < 10
            ? storage.remove([key, key + "/"])
            : storage.set({ [key]: { title, time, duration: video.duration, updated: Date.now() } });
        update.catch(console.warn);
    }

    function playerUI(wrapper) {
        const host = document.createElement("div");
        host.style.cssText = "position:absolute;top:12px;right:12px;z-index:100;max-width:calc(100% - 24px)";
        host.dataset.vodStudio = "";
        const shadow = host.attachShadow({ mode: "open" });
        shadow.innerHTML = [
            '<style>:host{font:600 14px system-ui;color:#f4f8f3;color-scheme:dark}*{box-sizing:border-box}',
            'button{font:inherit;cursor:pointer;color:inherit;background:#171b17;border:1px solid #3d4d3b;border-radius:10px;min-height:36px;padding:4px 11px}',
            'button:hover{background:#24321f}button:focus-visible,input:focus-visible{outline:2px solid #53fc18;outline-offset:2px}',
            'details{width:min(250px,100%)}summary{cursor:pointer;list-style:none;background:#0f130f;color:#53fc18;border:1px solid #3d4d3b;border-radius:30px;padding:9px 14px;min-height:38px;width:max-content;margin-left:auto}',
            '.panel{margin-top:7px;background:#0c0f0c;border:1px solid #3d4d3b;padding:12px;border-radius:14px;box-shadow:0 12px 32px #0008}',
            'label{display:flex;justify-content:space-between}input{width:100%;margin:8px 0;accent-color:#53fc18}',
            '.presets{display:flex;gap:5px;flex-wrap:wrap}.status{margin:8px 0 0;color:#53fc18}output{color:#53fc18}</style>',
            '<details><summary aria-label="VOD Studio oynatma hızı">1.00×</summary><div class="panel">',
            '<label for="rate">Oynatma hızı <output>1.00×</output></label><input id="rate" type="range" min=".25" max="4" step=".01" value="1">',
            '<div class="presets"></div><p class="status" role="status" hidden></p></div></details><p class="status" role="status" hidden>Geçici hız · 2×</p>'
        ].join("");
        const slider = shadow.querySelector("input");
        const button = shadow.querySelector("summary");
        const menu = shadow.querySelector("details");
        const output = shadow.querySelector("output");
        const [status, badge] = shadow.querySelectorAll(".status");
        for (const rate of [1, 1.05, 1.25, 1.5, 2]) {
            const preset = document.createElement("button");
            preset.textContent = speedLabel(rate);
            preset.onclick = () => selectSpeed(rate);
            shadow.querySelector(".presets").append(preset);
        }
        slider.oninput = () => {
            settings.speed = speedValue(slider.value);
            if (active) apply(active);
        };
        slider.onchange = () => selectSpeed(slider.value);
        host.addEventListener("click", event => event.stopPropagation());
        wrapper.append(host);
        return { host, button, menu, slider, output, status, badge };
    }

    function detach() {
        if (!active) return;
        release(false);
        const { video, host, wrapper, previousPosition, events, initialRate } = active;
        events.abort();
        host.remove();
        if (previousPosition !== null && wrapper.style.position === "relative") wrapper.style.position = previousPosition;
        if (video.isConnected && video.playbackRate !== initialRate) video.playbackRate = initialRate;
        active = undefined;
    }

    function refresh() {
        if (!loaded) return;
        const path = vodPath(location.pathname);
        const videos = path ? [...document.querySelectorAll("video")] : [];
        const video = videos.filter(item => item.getBoundingClientRect().width > 0)
            .sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0];
        if (active?.path === path && active?.video === video && active?.host.isConnected) return;
        detach();
        const wrapper = video?.parentElement;
        if (!wrapper || !path) return;
        const previousPosition = getComputedStyle(wrapper).position === "static" ? wrapper.style.position : null;
        if (previousPosition !== null) wrapper.style.position = "relative";
        const events = new AbortController();
        const session = active = {
            ...playerUI(wrapper), path, video, wrapper, events, previousPosition,
            key: prefix + path, last: 0, initialRate: video.playbackRate, ready: false, read: false
        };
        session.host.hidden = true;
        const restore = () => {
            if (!current(session)) {
                session.host.hidden = true;
                return;
            }
            session.host.hidden = false;
            apply(session);
            if (!session.read || session.ready) return;
            session.ready = true;
            const saved = position(session.saved);
            if (settings.resume && video.currentTime < 5 && saved >= 5 && saved < video.duration - 10) {
                video.currentTime = saved;
                session.last = saved;
                session.status.textContent = "Devam edildi · " + timestamp(saved);
                session.status.hidden = false;
            }
        };
        const options = { signal: events.signal };
        for (const event of ["loadedmetadata", "durationchange"]) video.addEventListener(event, restore, options);
        video.addEventListener("timeupdate", () => save(session), options);
        for (const event of ["pause", "seeked", "ended"]) video.addEventListener(event, () => save(session, true), options);
        video.addEventListener("emptied", () => { session.host.hidden = true; release(false); }, options);
        storage.get([session.key, session.key + "/"]).then(items => {
            session.saved = items[session.key] ?? items[session.key + "/"];
        }).catch(console.warn).finally(() => {
            session.read = true;
            restore();
        });
        restore();
    }

    function release(toggle = false) {
        if (!space) return;
        const press = space;
        clearTimeout(press.timer);
        space = undefined;
        if (!current(press.session)) return;
        apply(press.session);
        if (toggle && !press.boosted) {
            const video = press.session.video;
            if (video.paused) video.play().catch(() => {});
            else video.pause();
        }
    }

    document.addEventListener("keydown", event => {
        if (!active || !current(active) || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        if (event.composedPath().some(node => node instanceof Element &&
            (node.isContentEditable || node.matches("input,textarea,select,button,summary,a,[role=button],[role=textbox],[role=slider],[data-vod-studio]")))) return;
        if (event.code === "Space" && settings.boost) {
            event.preventDefault();
            event.stopImmediatePropagation();
            if (event.repeat || space) return;
            const session = active;
            space = { session, boosted: false, timer: setTimeout(() => {
                if (!current(session)) return release();
                space.boosted = true;
                apply(session);
                if (session.video.paused) {
                    session.video.play().catch(() => {});
                }
            }, 280) };
            return;
        }
        if (event.repeat) return;
        const delta = event.key === settings.shortcutUp ? .05 : event.key === settings.shortcutDown ? -.05 : 0;
        if (delta || event.key === settings.shortcut2x || event.key === "\\") {
            event.preventDefault();
            event.stopImmediatePropagation();
            selectSpeed(delta ? Number(settings.speed) + delta : event.key === "\\" ? 1 : 2);
        }
    }, true);
    document.addEventListener("keyup", event => {
        if (event.code !== "Space" || !space) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        release(true);
    }, true);
    window.addEventListener("blur", () => release());
    window.addEventListener("pagehide", () => {
        release();
        if (active) save(active, true);
    });
    document.addEventListener("visibilitychange", () => {
        if (!document.hidden) return;
        release();
        if (active) save(active, true);
    });
    document.addEventListener("pointerdown", event => {
        if (active && !event.composedPath().includes(active.host)) active.menu.open = false;
    });
    document.addEventListener("keydown", event => {
        if (event.key === "Escape" && active?.menu.open) {
            active.menu.open = false;
            active.button.focus();
        }
    });
    window.addEventListener("popstate", refresh);
    setInterval(refresh, 350);
})();
