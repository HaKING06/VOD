(() => {
    let settings = { ...defaults };
    let active;
    let space;
    let loaded = false;
    let speedPath;
    let speedOverride;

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
        const selected = speedOverride ?? speedValue(settings.speed);
        const rate = space?.boosted ? 2 : selected;
        if (session.video.playbackRate !== rate) session.video.playbackRate = rate;
        session.button.textContent = speedLabel(rate);
        session.output.textContent = speedLabel(selected);
        session.slider.value = selected;
        session.host.toggleAttribute("data-boosted", Boolean(space?.boosted));
        for (const { rate: presetRate, preset } of session.presets) {
            preset.setAttribute("aria-pressed", String(presetRate === selected));
        }
    }

    function selectSpeed(speed) {
        if (!active || !current(active)) return;
        speedOverride = speedValue(speed);
        apply(active);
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

    function playerUI() {
        const host = document.createElement("div");
        host.dataset.vodStudio = "";
        const shadow = host.attachShadow({ mode: "open" });
        shadow.innerHTML = [
            '<style>:host{display:inline-flex;position:relative;flex:none;align-items:center;justify-content:center;box-sizing:border-box;font:600 14px/1.4 system-ui;color:#f5f6f7;color-scheme:dark}:host([hidden]),[hidden]{display:none!important}*{box-sizing:border-box}',
            ':host([data-open]){z-index:30}',
            'button{font:inherit;color:inherit;cursor:pointer;border:0;background:transparent;border-radius:6px;min-height:40px}',
            'button:hover,button[aria-expanded=true],button[aria-pressed=true]{background:#ffffff20}button:focus-visible,input:focus-visible{outline:2px solid #53fc18;outline-offset:-2px}',
            '.trigger{min-width:48px;padding:0 7px;white-space:nowrap;font-variant-numeric:tabular-nums;text-shadow:0 1px 3px #000}',
            '.panel:popover-open{position:fixed;inset:auto;margin:0;color:inherit;overflow:auto}.panel{position:absolute;right:0;bottom:calc(100% + 8px);width:min(252px,calc(100vw - 24px));background:#0b0e10f5;border:1px solid #303337;border-radius:9px;box-shadow:0 8px 28px #0009;padding:11px}',
            'label{display:flex;justify-content:space-between;gap:8px}input{display:block;width:100%;height:30px;margin:4px 0;accent-color:#53fc18}',
            'output{font-variant-numeric:tabular-nums}.presets{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:3px}.presets button{min-height:34px;padding:0 2px;font-size:12px}',
            '.status{position:absolute;bottom:calc(100% + 8px);right:0;white-space:nowrap;margin:0;padding:6px 9px;border-radius:6px;background:#0b0e10f5;font-size:12px;pointer-events:none}',
            ':host([data-open]) .status{display:none}:host([data-boosted]) .trigger{color:#53fc18}</style>',
            '<button class="trigger" type="button" title="Özel oynatma hızı" aria-label="VOD Studio özel oynatma hızı" aria-expanded="false" aria-controls="speed-panel">1.00×</button>',
            '<div class="panel" id="speed-panel" hidden>',
            '<label for="rate">Özel oynatma hızı <output for="rate">1.00×</output></label><input id="rate" type="range" min=".25" max="4" step=".01" value="1">',
            '<div class="presets"></div></div><p class="status" role="status" hidden></p>'
        ].join("");
        const slider = shadow.querySelector("input");
        const button = shadow.querySelector(".trigger");
        const panel = shadow.querySelector(".panel");
        const output = shadow.querySelector("output");
        const status = shadow.querySelector(".status");
        const presets = [1, 1.05, 1.25, 2].map(rate => {
            const preset = document.createElement("button");
            preset.type = "button";
            preset.textContent = speedLabel(rate);
            preset.onclick = () => selectSpeed(rate);
            shadow.querySelector(".presets").append(preset);
            return { rate, preset };
        });
        const topLayer = typeof panel.showPopover === "function";
        if (topLayer) panel.popover = "manual";
        const placePanel = () => {
            if (panel.hidden || !topLayer) return;
            const rect = button.getBoundingClientRect();
            const width = Math.min(252, document.documentElement.clientWidth - 24);
            panel.style.left = `${Math.max(12, Math.min(rect.right - width, innerWidth - width - 12))}px`;
            panel.style.bottom = `${innerHeight - rect.top + 8}px`;
            panel.style.maxHeight = `${Math.max(70, rect.top - 16)}px`;
        };
        const openMenu = open => {
            if (open === !panel.hidden) return;
            if (!open && topLayer) panel.hidePopover();
            panel.hidden = !open;
            if (open && topLayer) {
                placePanel();
                panel.showPopover();
            }
            host.toggleAttribute("data-open", open);
            button.setAttribute("aria-expanded", String(open));
        };
        button.onclick = () => openMenu(panel.hidden);
        slider.oninput = () => selectSpeed(slider.value);
        host.addEventListener("click", event => event.stopPropagation());
        return { host, button, panel, openMenu, placePanel, slider, output, status, presets };
    }

    function mountControls(session) {
        const { video, host, openMenu } = session;
        const player = video.closest("#injected-channel-player") || video.parentElement;
        if (!player) return;
        const controls = [...player.querySelectorAll("button,[role=button]")];
        const label = control => [
            control.getAttribute("aria-label"), control.title, control.getAttribute("data-testid"),
            control.getAttribute("data-tooltip-content")
        ].join(" ");
        const anchor = controls.find(control => /playback.speed|oynatma h[ıi]z[ıi]/i.test(label(control))) ||
            controls.find(control => /full.?screen|tam ekran/i.test(label(control)));
        let item = anchor;
        while (item && item.parentElement !== player &&
            !/flex|grid/.test(getComputedStyle(item.parentElement).display)) {
            item = item.parentElement;
        }
        if (!item || item.parentElement === player) {
            openMenu(false);
            host.remove();
            return;
        }
        if (host.previousElementSibling !== item) {
            openMenu(false);
            item.after(host);
        }
        const rect = anchor.getBoundingClientRect();
        let visible = rect.width > 0 && rect.height > 0 &&
            (anchor.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ?? true) &&
            getComputedStyle(anchor).pointerEvents !== "none";
        for (let parent = item.parentElement; visible && parent && parent !== player; parent = parent.parentElement) {
            if (getComputedStyle(parent).overflowY === "visible") continue;
            const bounds = parent.getBoundingClientRect();
            visible = rect.top < bounds.bottom && rect.bottom > bounds.top && bounds.height > 0;
        }
        if (document.fullscreenElement && !document.fullscreenElement.contains(host)) visible = false;
        if (!visible) openMenu(false);
        host.hidden = !visible || !current(session);
    }
    function detach() {
        if (!active) return;
        release(false);
        const { video, host, events, initialRate } = active;
        active.openMenu(false);
        events.abort();
        host.remove();
        if (video.isConnected && video.playbackRate !== initialRate) video.playbackRate = initialRate;
        active = undefined;
    }

    function refresh() {
        if (!loaded) return;
        const path = vodPath(location.pathname);
        if (path !== speedPath) {
            speedPath = path;
            speedOverride = undefined;
        }
        const videos = path ? [...document.querySelectorAll("video")] : [];
        const video = videos.filter(item => item.getBoundingClientRect().width > 0)
            .sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0];
        if (active?.path === path && active?.video === video && active) {
            mountControls(active);
            active.placePanel();
            return;
        }
        detach();
        if (!video || !path) return;
        const events = new AbortController();
        const session = active = {
            ...playerUI(), path, video, events,
            key: prefix + path, last: 0, initialRate: video.playbackRate, ready: false, read: false
        };
        session.host.hidden = true;
        const restore = () => {
            if (!current(session)) {
                session.openMenu(false);
                session.host.hidden = true;
                return;
            }
            mountControls(session);
            apply(session);
            if (!session.read || session.ready) return;
            session.ready = true;
            const saved = position(session.saved);
            if (settings.resume && video.currentTime < 5 && saved >= 5 && saved < video.duration - 10) {
                video.currentTime = saved;
                session.last = saved;
                session.status.textContent = "Devam edildi · " + timestamp(saved);
                session.status.hidden = false;
                setTimeout(() => { session.status.hidden = true; }, 4200);
            }
        };
        const options = { signal: events.signal };
        for (const event of ["loadedmetadata", "durationchange"]) video.addEventListener(event, restore, options);
        video.addEventListener("timeupdate", () => save(session), options);
        for (const event of ["pause", "seeked", "ended"]) video.addEventListener(event, () => save(session, true), options);
        video.addEventListener("emptied", () => { session.openMenu(false); session.host.hidden = true; release(false); }, options);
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
            selectSpeed(delta ? (speedOverride ?? speedValue(settings.speed)) + delta : event.key === "\\" ? 1 : 2);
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
        if (active && !event.composedPath().includes(active.host)) active.openMenu(false);
    });
    document.addEventListener("keydown", event => {
        if (event.key === "Escape" && active && !active.panel.hidden) {
            active.openMenu(false);
            active.button.focus();
        }
    });
    document.addEventListener("fullscreenchange", refresh);
    window.addEventListener("popstate", refresh);
    setInterval(refresh, 350);
})();
