import type { Route } from "../router";
import "../components/coffee-bag";

export const home: Route = {
    path: "/",
    title: "Home",
    render: () => `
    <coffee-bag src="/models/coffee_bag.glb" decal="/images/kiln.png" decal-face="back" decal-scale-x="1.2" decal-scale-y="0.9" decal-offset-x="-0.08">
        <div class="intro-steps"><h3>1. Single origin</h3><p>Sourced from one farm.</p></div>
        <div class="intro-steps"><h3>2. Small-batch roast</h3><p>Roasted on-site weekly.</p></div>
        <div class="intro-steps"><h3>3. Sealed fresh</h3><p>Valve-sealed the same day.</p></div>
        <div class="intro-steps"><h3>4. Brew it</h3><p>Add water. Enjoy.</p></div>
    </coffee-bag>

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
