import type { Route } from "../router";

export const home: Route = {
    path: "/",
    title: "Home",
    render: () => `
    <section class="hero">
      <h1 class="hero-title">Slow-roasted, small-batch coffee</h1>
      <p class="hero-subtitle">
        Kiln Coffee roasts in tiny batches so every cup lands fresh,
        balanced, and unmistakably yours.
      </p>
      <a href="#/menu" class="btn">Explore the menu</a>
    </section>
  `,
};
