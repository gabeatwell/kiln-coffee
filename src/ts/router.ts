export interface Route {
    path: string;
    title: string;
    render: () => string;
    onMount?: (container: HTMLElement) => void;
}

function normalize(hash: string): string {
    const raw = hash.replace(/^#/, "") || "/";
    return raw.startsWith("/") ? raw : `/${raw}`;
}

function updateActiveNav(path: string): void {
    const links = document.querySelectorAll<HTMLAnchorElement>(
        ".site-nav .nav-link",
    );
    links.forEach((link) => {
        const target = normalize(link.getAttribute("href") ?? "");
        link.classList.toggle("is-active", target === path);
    });
}

export function createRouter(app: HTMLElement, routes: Route[]): void {
    const fallback = routes[0];
    const byPath = new Map(routes.map((r) => [r.path, r]));

    const resolve = () => {
        const path = normalize(window.location.hash);
        const route = byPath.get(path) ?? fallback;

        app.innerHTML = route.render();
        document.title = `${route.title} · Kiln Coffee`;
        updateActiveNav(route.path);
        route.onMount?.(app);
    };

    window.addEventListener("hashchange", resolve);
    resolve();
}
