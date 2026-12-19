import "../css/style.css";
import { createSections } from "./router";
import { initSeo } from "./seo";
import type { Route } from "./router";
import { home } from "./views/home";
import { menu } from "./views/menu";
import { about } from "./views/about";

const app = document.querySelector<HTMLElement>("#app");
if (!app) throw new Error("Missing #app mount point");

const routes: Route[] = [home, menu, about];
createSections(routes);
initSeo();
