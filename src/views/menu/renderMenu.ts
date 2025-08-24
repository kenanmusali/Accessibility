// @ts-ignore
import template from "./menu.html";

import FilterButtons from "./FilterButtons";
import ContentButtons from "./ContentButtons";
import ToolButtons from "../../enum/TOOL_PRESETS";

import renderButtons from "./renderButtons";
import darkContrastIcon from "../../icons/darkContrastIcon.svg";
import adjustFontSize from "../../tools/adjustFontSize";
import renderTools from "./renderTools";
import reset from "./reset";
import translateWidget from "./translateWidget";

import { ILanguage, LANGUAGES } from "../../i18n/Languages";

import css from "./menu.css";
import enableContrast from "@/tools/enableContrast";
import { pluginConfig } from "@/globals/pluginConfig";
import { userSettings, setUserStateSettings, saveUserSettings } from "@/globals/userSettings";
import { changeLanguage } from "@/i18n/changeLanguage";
import toggleMenu from "./toggleMenu";
import { $widget } from "../widget/widget";

export default function renderMenu() {
    const $container: HTMLElement = document.createElement("div");
    // Replace JSX-style <GlassElement ...>...</GlassElement> (case-insensitive) with a placeholder div that carries data-attributes
    const processedTemplate = template.replace(/<GlassElement([\s\S]*?)>([\s\S]*?)<\/GlassElement>/gi, (match, attrs = '', inner = '') => {
        // normalize JSX comments inside inner content
        inner = inner.replace(/\{\/\*[\s\S]*?\*\/\}/g, '');

        // parse attributes robustly: supports width={200}, width="200", width='200', width=200
        let dataAttrs = '';
        const attrRe = /(\w+)\s*=\s*(?:\{([^}]+)\}|"([^"]*)"|'([^']*)'|([^\s>]+))/g;
        let m: RegExpExecArray | null;
        while ((m = attrRe.exec(attrs)) !== null) {
            const name = m[1];
            const val = m[2] ?? m[3] ?? m[4] ?? m[5] ?? '';
            const clean = String(val).replace(/^[\s"'\{]+|[\s"'\}]+$/g, '');
            dataAttrs += ` data-${name}="${clean}"`;
        }

        return `<div class="asw-glass-placeholder"${dataAttrs}>${inner}</div>`;
    });

    // Normalize any overlay class to the expected .asw-overlay so CSS rules apply
    const finalTemplate = processedTemplate.replace(/class\s*=\s*"overlay"/gi, 'class="asw-overlay"');

    $container.innerHTML = `<style>${css}</style>` + finalTemplate;

    const $menu = $container.querySelector(".asw-menu") as HTMLElement;
    if ($menu && pluginConfig?.position?.includes("right")) {
        $menu.style.right = '0px';
        $menu.style.left = 'auto';
    }

    $menu.querySelector(".content").innerHTML = renderButtons(ContentButtons);
    $menu.querySelector(".tools").innerHTML = renderButtons(ToolButtons, 'asw-tools');

    // Render a single grouped Contrast toggle in the main menu.
    // Clicking this opens a separate contrast panel (rendered outside .asw-menu).
    const contrastToggleHtml = `<button class="asw-btn asw-contrast-toggle" type="button" data-key="contrast" title="Contrast">${darkContrastIcon}<span class="asw-translate">Contrast</span></button>`;
    $menu.querySelector(".contrast").innerHTML = contrastToggleHtml;

    // Add Language toggle (mirrors Contrast UX): opens a separate fixed panel with languages
    const languageToggleHtml = `<button class="asw-btn asw-language-toggle" type="button" data-key="language" title="Language"><span class="asw-translate">Language</span></button>`;
    // place language toggle beside the contrast toggle so it's visible and consistent
    $menu.querySelector('.contrast').insertAdjacentHTML('beforeend', languageToggleHtml);

    // *** States UI Rendering ***
    const states: any = userSettings?.states || {};

    const fontSize = Number(states?.fontSize) || 1;
    if (fontSize != 1) {
        $menu.querySelector(".asw-amount").innerHTML = `${fontSize * 100}%`;
    }

    if (states) {
        const buttons = Array.from($container.querySelectorAll('.asw-btn')) as HTMLElement[];

        (Object as any).entries(states).forEach(([key, value]) => {
            if (value && key !== "fontSize") {
                const selector = key === "contrast" ? states[key] : key;
                const btn = buttons.find(b => (b.dataset as DOMStringMap).key === selector || (b.dataset as any)['key'] === selector);
                if (btn) btn.classList.add("asw-selected");
            }
        });
    }

    // *** Translations ***
    if (!LANGUAGES.some(lang => lang.code === userSettings.lang)) {
        userSettings.lang = "en";
    }

    // The language <select> may be missing (user removed it). Make all operations conditional.
    const $lang = $menu.querySelector("#asw-language") as HTMLSelectElement | null;
    if ($lang) {
        const langOptions = LANGUAGES.map((lang: ILanguage) => `<option value="${lang.code}">${lang.label}</option>`).join('');
        $lang.innerHTML = langOptions;
        $lang.value = userSettings.lang;
        $lang.addEventListener("change", (event) => {
            changeLanguage((event.target as HTMLSelectElement).value);
        });
    }

    // *** Utils ***
    $container.querySelectorAll('.asw-menu-close, .asw-overlay').forEach((el) =>
        el.addEventListener('click', toggleMenu)
    );

    // Replace any .asw-glass-placeholder with an actual DOM .box element using the provided props
    $container.querySelectorAll('.asw-glass-placeholder').forEach((ph: Element) => {
        const el = document.createElement('div');
        el.className = 'box';

        const ds = (ph as HTMLElement).dataset as DOMStringMap;
        const width = ds.width ? Number(ds.width) : 200;
        const height = ds.height ? Number(ds.height) : 500;
        const radius = ds.radius ? Number(ds.radius) : 25;
        const depth = ds.depth ? Number(ds.depth) : 8;
        const blur = ds.blur ? Number(ds.blur) : 0.8;
        const chromatic = ds.chromaticAberration ? Number(ds.chromaticAberration) : 0;
        const debug = ds.debug === 'true';

        // Basic style approximating the React component output. The package already injects detailed styles on import.
        el.style.width = `${width}px`;
        el.style.height = `${height}px`;
        el.style.borderRadius = `${radius}px`;
        el.style.position = 'relative';
        // Backdrop blur approximation; the React component also uses an SVG backdrop URL which we omit here for simplicity.
        el.style.backdropFilter = `blur(${blur}px) brightness(1.1) saturate(1.5)`;
        // set vendor-prefixed backdrop filter using setProperty to avoid TS typed property issue
        try {
            (el.style as any).webkitBackdropFilter = `blur(${blur}px) brightness(1.1) saturate(1.5)`;
        } catch {}

        if (debug) {
            el.style.outline = '1px solid rgba(255,0,0,0.6)';
        }

        // move any inner content (markup) from placeholder into our box
        el.innerHTML = (ph as HTMLElement).innerHTML;

        ph.replaceWith(el);
    });

    $container.querySelectorAll('.asw-menu-reset').forEach((el) =>
        el.addEventListener('click', reset)
    );

    // --- Contrast panel (side menu) ---
    const contrastItems = FilterButtons.filter(b => (['dark-contrast', 'light-contrast', 'high-contrast'] as string[]).indexOf(b.key) >= 0);
    const $contrastPanel: HTMLElement = document.createElement('div');
    $contrastPanel.className = 'asw-contrast-panel';
    $contrastPanel.innerHTML = renderButtons(contrastItems, 'asw-filter');
    // Append panel next to menu container so it's visually outside the main menu
    $container.appendChild($contrastPanel);

    // --- Language panel ---
    const $languagePanel: HTMLElement = document.createElement('div');
    $languagePanel.className = 'asw-language-panel';
    // build language list HTML
    const langItemsHtml = LANGUAGES.map(l => `<button class="asw-btn asw-lang-item" type="button" data-key="${l.code}">${l.label}</button>`).join('');
    $languagePanel.innerHTML = langItemsHtml;
    $container.appendChild($languagePanel);
    // highlight current language in the panel
    const currentLang = userSettings?.lang || 'en';
    const $langItemsInit = $languagePanel.querySelectorAll('.asw-lang-item');
    $langItemsInit.forEach((btn: Element) => {
        if ((btn as HTMLElement).dataset.key === currentLang) {
            btn.classList.add('asw-selected');
        }
    });

    const $contrastToggle = $menu.querySelector('.asw-contrast-toggle') as HTMLElement;
    $contrastToggle.addEventListener('click', (e) => {
        e.stopPropagation();
        // compute fixed position so the panel aligns next to the toggle/button
        const rect = ($contrastToggle as HTMLElement).getBoundingClientRect();
        $contrastPanel.style.position = 'fixed';

        // Preferred placement: right of toggle. If not enough space, place to the left.
        const gap = 8;
        const panelWidth = $contrastPanel.getBoundingClientRect().width || 200;
        const spaceRight = window.innerWidth - rect.right - gap;
        const spaceLeft = rect.left - gap;

        if (spaceRight >= panelWidth) {
            $contrastPanel.style.left = `${rect.right + gap}px`;
            $contrastPanel.style.right = 'auto';
        } else if (spaceLeft >= panelWidth) {
            $contrastPanel.style.left = 'auto';
            $contrastPanel.style.right = `${window.innerWidth - rect.left + gap}px`;
        } else {
            // fallback: clamp within viewport
            const left = Math.min(Math.max(rect.right + gap, 8), window.innerWidth - panelWidth - 8);
            $contrastPanel.style.left = `${left}px`;
            $contrastPanel.style.right = 'auto';
        }

        // vertical clamp so the panel doesn't go out of frame
        const maxTop = window.innerHeight - 8; // keep small padding
        let top = rect.top;
        const panelHeight = $contrastPanel.getBoundingClientRect().height || 200;
        if (top + panelHeight > maxTop) {
            top = Math.max(8, window.innerHeight - panelHeight - 8);
        }
        $contrastPanel.style.top = `${top}px`;

        $contrastPanel.classList.toggle('open');
    });

    const $languageToggle = $menu.querySelector('.asw-language-toggle') as HTMLElement;
    if ($languageToggle) {
        $languageToggle.addEventListener('click', (e) => {
            e.stopPropagation();
            const rect = ($languageToggle as HTMLElement).getBoundingClientRect();
                $languagePanel.style.position = 'fixed';

                const gap = 8;
                const panelWidth = $languagePanel.getBoundingClientRect().width || 240;
                const spaceRight = window.innerWidth - rect.right - gap;
                const spaceLeft = rect.left - gap;

                if (spaceRight >= panelWidth) {
                    $languagePanel.style.left = `${rect.right + gap}px`;
                    $languagePanel.style.right = 'auto';
                } else if (spaceLeft >= panelWidth) {
                    $languagePanel.style.left = 'auto';
                    $languagePanel.style.right = `${window.innerWidth - rect.left + gap}px`;
                } else {
                    const left = Math.min(Math.max(rect.right + gap, 8), window.innerWidth - panelWidth - 8);
                    $languagePanel.style.left = `${left}px`;
                    $languagePanel.style.right = 'auto';
                }

                // vertical clamp
                const panelHeight = $languagePanel.getBoundingClientRect().height || 300;
                let top = rect.top;
                if (top + panelHeight > window.innerHeight - 8) {
                    top = Math.max(8, window.innerHeight - panelHeight - 8);
                }
                $languagePanel.style.top = `${top}px`;
                $languagePanel.classList.toggle('open');
        });
    }

    // language selection handling
    $languagePanel.querySelectorAll('.asw-lang-item').forEach((el: Element) => {
        el.addEventListener('click', (ev) => {
            const code = (el as HTMLElement).dataset.key;
            if (!code) return;

            // update visual selection
            $languagePanel.querySelectorAll('.asw-lang-item').forEach((b) => b.classList.remove('asw-selected'));
            (el as HTMLElement).classList.add('asw-selected');

            // update select value if present
            const $selectElement = $menu.querySelector('#asw-language') as HTMLSelectElement | null;
            if ($selectElement) $selectElement.value = code;

            // change language and save
            changeLanguage(code);
            (userSettings as any).lang = code;
            saveUserSettings();

            // close panel
            $languagePanel.classList.remove('open');
        });
    });

    // Clicking outside the panel closes it
    document.addEventListener('click', (ev) => {
        const target = ev.target as HTMLElement;
        if (!$contrastPanel.contains(target) && !$contrastToggle.contains(target)) {
            $contrastPanel.classList.remove('open');
        }
        if (!$languagePanel.contains(target) && !$languageToggle?.contains(target)) {
            $languagePanel.classList.remove('open');
        }
    });

    // *** Controls ***
    $menu.querySelectorAll(".asw-plus, .asw-minus").forEach((el: HTMLElement) => {
        el.addEventListener("click", () => {
            const difference = 0.1;

            let fontSize = (userSettings?.states as any)?.fontSize || 1;
            if (el.classList.contains('asw-minus')) {
                fontSize -= difference;
            } else {
                fontSize += difference;
            }

            fontSize = Math.max(fontSize, 0.1);
            fontSize = Math.min(fontSize, 2);
            fontSize = Number(fontSize.toFixed(2));

            document.querySelector(".asw-amount").textContent = `${(fontSize * 100).toFixed(0)}%`;

            adjustFontSize(fontSize);
            (userSettings.states as any).fontSize = fontSize;

            saveUserSettings();
        });
    });

    // Attach handlers to all buttons inside the rendered container (includes contrast panel)
    $container.querySelectorAll(".asw-btn").forEach((el: HTMLElement) => {
        el.addEventListener("click", () => {
            const key = el.dataset.key;
            const isSelected = !el.classList.contains("asw-selected");
            
            // --- Contrast ---
            if (el.classList.contains("asw-filter")) {
                // remove selection from all filter buttons across the container
                $container.querySelectorAll(".asw-filter").forEach((el: HTMLElement) =>
                    el.classList.remove("asw-selected")
                );

                if (isSelected) {
                    el.classList.add("asw-selected");
                }

                (userSettings.states as any).contrast = isSelected ? key : false;
                enableContrast((userSettings.states as any).contrast);

                return;
            }
            
            el.classList.toggle("asw-selected", isSelected);
            userSettings.states[key] = isSelected;
            renderTools();

            saveUserSettings();
        });
    });

    $widget.appendChild($container);

    return $container;
}