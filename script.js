/*
 * kaihang.dev homepage script: footer year, dark/light toggle and the getou_ keyboard.
 * Dark is the default. The choice is stored under kaihang.theme.v2.
 * No build step, no tracking, no network requests beyond this site's own files.
 */

const THEME_KEY = "kaihang.theme.v2";
const root = document.documentElement;
const toggle = document.getElementById("theme-toggle");
let pad = null;

const currentTheme = () => (root.dataset.theme === "light" ? "light" : "dark");

function applyTheme(theme) {
    if (theme === "light") root.dataset.theme = "light";
    else delete root.dataset.theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "light" ? "#ffffff" : "#161616");
    if (toggle) toggle.textContent = theme === "light" ? "Dark theme" : "Light theme";
    if (theme === "light") {
        const still = document.querySelector(".still-light");
        if (still) still.loading = "eager";
    }
    if (pad) pad.setTheme(theme);
}

if (toggle) {
    applyTheme(currentTheme());
    toggle.hidden = false;
    toggle.addEventListener("click", () => {
        const next = currentTheme() === "light" ? "dark" : "light";
        try { localStorage.setItem(THEME_KEY, next); } catch (e) { /* storage blocked */ }
        applyTheme(next);
    });
}

document.getElementById("year").textContent = String(new Date().getFullYear());

/* ---------- keyboard ---------- */
const padBox = document.getElementById("pad");
const padLive = document.getElementById("pad-live");
const caption = document.getElementById("pad-caption");
const links = Array.from(document.querySelectorAll("#pad-links a"));

if (padBox && padLive && caption && links.length === 12) {
    const defaultText = caption.dataset.default || caption.textContent;
    let hoverLabel = null;
    let focusIndex = -1;

    const show = () => {
        const text = focusIndex >= 0 ? links[focusIndex].textContent.trim() : hoverLabel || defaultText;
        if (caption.textContent !== text) caption.textContent = text;
    };

    links.forEach((a, i) => {
        a.addEventListener("focus", () => {
            focusIndex = i;
            if (pad) pad.pressKey(i);
            show();
        });
        a.addEventListener("blur", () => {
            if (focusIndex === i) focusIndex = -1;
            if (pad) pad.pressKey(null);
            show();
        });
    });

    import("./assets/pad/pad.js").then((mod) => {
        const instance = mod.mountPad(padLive, {
            keys: links.map((a) => ({ label: a.textContent.trim(), href: a.getAttribute("href") })),
            onKey(label) { hoverLabel = label; show(); },
            theme: currentTheme(),
        });
        if (!instance) return; // no WebGL: the still stays
        pad = instance;
        if (focusIndex >= 0) pad.pressKey(focusIndex);
        // keep the still until the live board has drawn its first frames
        requestAnimationFrame(() => requestAnimationFrame(() => padBox.classList.add("live")));
    }).catch(() => { /* keep the still */ });
}
