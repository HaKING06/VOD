const api = globalThis.browser || globalThis.chrome;
const storage = api.storage.local;
const defaults = { speed: 1, resume: true, boost: true, shortcutUp: "]", shortcutDown: "[", shortcut2x: "2" };
const prefix = "kick_vod_";
const vodPath = path => path.match(/^\/(?:[\w-]+\/)?videos\/([a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12})\/?$/i)?.[0].replace(/\/$/, "");
const speedValue = value => Math.round(Math.max(.25, Math.min(4, Number(value) || 1)) * 100) / 100;
const speedLabel = value => Number(value).toFixed(2) + "×";
function position(entry) {
    return typeof entry === "number" ? entry : Number(entry?.time);
}
function timestamp(seconds) {
    return new Date(Math.floor(seconds) * 1000).toISOString().slice(11, 19).replace(/^00:/, "");
}
