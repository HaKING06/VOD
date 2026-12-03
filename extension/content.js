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
        updateSpeedMenu(session);
    }

    function updateSpeedMenu(session) {
        const selected = speedOverride ?? speedValue(settings.speed);
        session.ui.output.textContent = speedLabel(selected);
        session.ui.slider.value = selected;
        for (const { rate: presetRate, preset } of session.ui.presets) {
            preset.setAttribute("aria-pressed", String(presetRate === selected));
        }
    }

    function selectSpeed(speed) {
        if (!active || vodPath(location.pathname) !== active.path) return;
        speedOverride = speedValue(speed);
        updateSpeedMenu(active);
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
        const host = document.createElement("span");
        host.dataset.vodStudio = "";
        const shadow = host.attachShadow({ mode: "open" });
        shadow.innerHTML = [
            '<style>:host{position:absolute;right:0;bottom:0;width:0;height:0;font:500 14px/1.4 system-ui;color:#f5f6f7;color-scheme:dark}:host([hidden]),[hidden]{display:none!important}*{box-sizing:border-box}',
            'button{font:inherit;color:inherit;cursor:pointer;border:0;background:transparent;border-radius:5px}',
            'button:hover{background:#ffffff19}button:focus-visible,input:focus-visible{outline:2px solid #53fc18;outline-offset:-2px}',
            '.panel{position:absolute;right:0;bottom:calc(100% + 8px);width:min(232px,calc(100vw - 24px));background:#000e;color:inherit;border:1px solid #ffffff24;border-radius:9px;margin:0;padding:5px;display:grid;grid-template-rows:minmax(0,1fr) auto;overflow:hidden}',
            '.panel:popover-open{position:fixed;inset:auto}.presets{display:grid;gap:1px;overflow:auto;scrollbar-width:thin}',
            '.preset{display:flex;justify-content:space-between;text-align:left;align-items:center;min-height:36px;padding:4px 10px;font-variant-numeric:tabular-nums}',
            '.preset::after{content:"✓";visibility:hidden}.preset[aria-pressed=true]::after{visibility:visible;color:#53fc18}',
            '.custom{border-top:1px solid #ffffff24;margin:4px 4px 0;padding:9px 5px 4px}',
            'label{display:flex;justify-content:space-between;gap:8px}output{font-variant-numeric:tabular-nums;color:#53fc18}',
            '.adjust{display:grid;grid-template-columns:38px minmax(0,1fr) 38px;gap:5px;align-items:center;margin-top:4px}',
            '.adjust button{height:38px;background:#ffffff12;font-size:17px}.adjust button:hover{background:#ffffff24}input{width:100%;margin:0;accent-color:#53fc18}',
            '.status{position:absolute;bottom:calc(100% + 8px);right:0;white-space:nowrap;margin:0;padding:6px 9px;border-radius:6px;background:#000e;font-size:12px;pointer-events:none}:host([data-open]) .status{display:none}</style>',
            '<div class="panel" role="dialog" aria-label="Oynatma hızı" hidden>',
            '<div class="presets" role="group" aria-label="Hazır hızlar"></div>',
            '<div class="custom"><label for="rate">Özel hız <output for="rate">1.00×</output></label>',
            '<div class="adjust"><button type="button" data-step="-.01" aria-label="Hızı 0,01 azalt">−</button><input id="rate" type="range" min=".25" max="4" step=".01" value="1"><button type="button" data-step=".01" aria-label="Hızı 0,01 artır">+</button></div></div>',
            '</div><p class="status" role="status" hidden></p>'
        ].join("");
        const slider = shadow.querySelector("input");
        const panel = shadow.querySelector(".panel");
        const output = shadow.querySelector("output");
        const status = shadow.querySelector(".status");
        const topLayer = typeof panel.showPopover === "function";
        if (topLayer) panel.popover = "manual";
        const ui = { host, panel, slider, output, status, anchor: null };
        const placePanel = () => {
            if (panel.hidden || !topLayer || !ui.anchor) return;
            const rect = ui.anchor.getBoundingClientRect();
            const width = Math.min(232, document.documentElement.clientWidth - 24);
            const above = rect.top >= 170 || rect.top >= innerHeight - rect.bottom;
            panel.style.left = Math.max(12, Math.min(rect.right - width, innerWidth - width - 12)) + "px";
            panel.style.top = above ? "auto" : (rect.bottom + 6) + "px";
            panel.style.bottom = above ? (innerHeight - rect.top + 6) + "px" : "auto";
            panel.style.maxHeight = Math.max(0, (above ? rect.top : innerHeight - rect.bottom) - 12) + "px";
        };
        let previousExpanded;
        const openMenu = (open, restoreFocus = false) => {
            if (open === !panel.hidden || !ui.anchor) return;
            if (open) {
                previousExpanded = ui.anchor.getAttribute("aria-expanded");
                ui.anchor.setAttribute("aria-expanded", "true");
                panel.hidden = false;
                if (topLayer) {
                    placePanel();
                    panel.showPopover();
                }
                (panel.querySelector('[aria-pressed="true"]') || slider).focus({ preventScroll: true });
            } else {
                if (topLayer) panel.hidePopover();
                panel.hidden = true;
                if (previousExpanded === null) ui.anchor.removeAttribute("aria-expanded");
                else ui.anchor.setAttribute("aria-expanded", previousExpanded);
                if (restoreFocus) ui.anchor.focus({ preventScroll: true });
            }
            host.toggleAttribute("data-open", open);
        };
        const presets = [.25, .5, .75, 1, 1.25, 1.5, 2].map(rate => {
            const preset = document.createElement("button");
            preset.type = "button";
            preset.className = "preset";
            preset.textContent = rate + "×";
            preset.onclick = () => {
                selectSpeed(rate);
                openMenu(false, true);
            };
            shadow.querySelector(".presets").append(preset);
            return { rate, preset };
        });
        for (const button of shadow.querySelectorAll("[data-step]")) {
            button.onclick = () => selectSpeed(Number(slider.value) + Number(button.dataset.step));
        }
        slider.oninput = () => selectSpeed(slider.value);
        host.addEventListener("click", event => event.stopPropagation());
        return Object.assign(ui, { openMenu, placePanel, presets });
    }

    const controlSelector = 'button,[role="button"]';
    const speedControl = /playback[\s_-]*speed|oynatma h[ıi]z[ıi]/i;

    function isSpeedControl(control) {
        return control instanceof Element && control.matches(controlSelector) && speedControl.test([
            control.getAttribute("aria-label"), control.getAttribute("title"), control.getAttribute("data-testid"),
            control.getAttribute("data-tooltip-content"), control.querySelector("svg")?.getAttribute("data-icon")
        ].join(" "));
    }

    function controlVisible(control) {
        return control?.isConnected && control.getClientRects().length > 0 &&
            (control.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ?? true) &&
            getComputedStyle(control).pointerEvents !== "none" &&
            (!document.fullscreenElement || document.fullscreenElement.contains(control));
    }

    function mountControls(session, target) {
        const { video, ui: { host, openMenu } } = session;
        const player = video.closest("#injected-channel-player") || video.parentElement;
        if (!player) return;
        const anchor = target || [session.ui.anchor, ...player.querySelectorAll(controlSelector)]
            .find(control => isSpeedControl(control) && player.contains(control) && controlVisible(control));
        if (session.ui.anchor !== anchor) {
            openMenu(false);
            session.ui.anchor = anchor;
        }
        if (!anchor) {
            host.remove();
            return;
        }
        if (host.previousElementSibling !== anchor) anchor.after(host);
        host.hidden = false;
    }
    function detach() {
        if (!active) return;
        release(false);
        const { video, events, initialRate, ui: { host } } = active;
        active.ui.openMenu(false);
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
            active.ui.placePanel();
            return;
        }
        detach();
        if (!video || !path) return;
        const events = new AbortController();
        const session = active = {
            ui: playerUI(), path, video, events,
            key: prefix + path, last: 0, initialRate: video.playbackRate, ready: false, read: false
        };
        session.ui.host.hidden = true;
        const restore = () => {
            if (active !== session || vodPath(location.pathname) !== session.path) return;
            mountControls(session);
            if (!current(session)) return;
            apply(session);
            if (!session.read || session.ready) return;
            session.ready = true;
            const saved = position(session.saved);
            if (settings.resume && video.currentTime < 5 && saved >= 5 && saved < video.duration - 10) {
                video.currentTime = saved;
                session.last = saved;
                session.ui.status.textContent = "Devam edildi · " + timestamp(saved);
                session.ui.status.hidden = false;
                setTimeout(() => { session.ui.status.hidden = true; }, 4200);
            }
        };
        const options = { signal: events.signal };
        for (const event of ["loadedmetadata", "durationchange"]) video.addEventListener(event, restore, options);
        video.addEventListener("timeupdate", () => save(session), options);
        for (const event of ["pause", "seeked", "ended"]) video.addEventListener(event, () => save(session, true), options);
        video.addEventListener("emptied", () => { session.ui.openMenu(false); session.ui.host.hidden = true; release(false); }, options);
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
    function nativeSpeedAction(event) {
        const path = vodPath(location.pathname);
        if (!path) return false;
        const control = event.composedPath().find(isSpeedControl);
        if (!control) return false;
        if (!active || active.path !== path) refresh();
        const player = active?.video.closest("#injected-channel-player") || active?.video.parentElement;
        if (active?.path !== path || !player?.contains(control)) return false;
        mountControls(active, control);
        updateSpeedMenu(active);
        return active.ui.anchor === control && active.ui.host.isConnected;
    }

    document.addEventListener("pointerdown", event => {
        if (event.button === 0 && nativeSpeedAction(event)) {
            event.stopImmediatePropagation();
        } else if (active && !event.composedPath().includes(active.ui.host)) {
            active.ui.openMenu(false);
        }
    }, true);
    document.addEventListener("click", event => {
        if (!nativeSpeedAction(event)) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        active.ui.openMenu(active.ui.panel.hidden, true);
    }, true);
    document.addEventListener("keydown", event => {
        if (event.key === "Escape" && active && !active.ui.panel.hidden) {
            event.preventDefault();
            event.stopImmediatePropagation();
            active.ui.openMenu(false, true);
        } else if (["Enter", " ", "ArrowDown"].includes(event.key) && nativeSpeedAction(event)) {
            event.preventDefault();
            event.stopImmediatePropagation();
            if (!event.repeat) active.ui.openMenu(active.ui.panel.hidden, true);
        }
    }, true);

    document.addEventListener("fullscreenchange", refresh);
    window.addEventListener("popstate", refresh);
    setInterval(refresh, 350);
})();
