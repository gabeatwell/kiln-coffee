import { setActiveSectionMeta } from "./seo";

export interface Route {
    target: string;
    title: string;
    render: () => string;
    onMount?: (container: HTMLElement) => void;
}

function headerOffset(): number {
    const header = document.querySelector<HTMLElement>(".site-header");
    return header ? header.offsetHeight : 0;
}

function scrollToId(id: string): void {
    const el = document.getElementById(id);
    if (!el) return;
    const top =
        el.getBoundingClientRect().top + window.scrollY - headerOffset();

    const reduce = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
    ).matches;
    window.scrollTo({ top, behavior: reduce ? "instant" : "smooth" });
}

function setupNav(): void {
    document.addEventListener("click", (e) => {
        const anchor = (e.target as Element | null)?.closest?.(
            'a[href^="#"]',
        ) as HTMLAnchorElement | null;
        if (!anchor) return;

        const id = anchor.getAttribute("href")?.replace(/^#\/?/, "");
        if (!id) return;

        e.preventDefault();
        scrollToId(id);
    });
}

function setupScrollSpy(routes: Route[]): void {
    const links = document.querySelectorAll<HTMLAnchorElement>(
        ".site-nav .nav-link",
    );
    const linkById = new Map<string, HTMLAnchorElement>();
    links.forEach((link) => {
        const id = link.getAttribute("href")?.replace(/^#\/?/, "");
        if (id) linkById.set(id, link);
    });

    const setActive = (id: string) => {
        links.forEach((link) =>
            link.classList.toggle("is-active", link === linkById.get(id)),
        );
        setActiveSectionMeta(id);
    };

    const observer = new IntersectionObserver(
        (entries) => {
            for (const entry of entries) {
                if (entry.isIntersecting) setActive(entry.target.id);
            }
        },
        { rootMargin: "-40% 0px -55% 0px", threshold: 0 },
    );

    routes.forEach((route) => {
        const el = document.getElementById(route.target);
        if (el) observer.observe(el);
    });
}

export function createSections(routes: Route[]): void {
    for (const route of routes) {
        const section = document.getElementById(route.target);
        if (!section) {
            console.warn(`Missing <section id="${route.target}">`);
            continue;
        }
        section.innerHTML = route.render();
        route.onMount?.(section);
    }

    setupNav();
    setupScrollSpy(routes);
}
