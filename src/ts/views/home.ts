import type { Route } from "../router";
import "../components/coffee-bag";

export const home: Route = {
    target: "home",
    title: "Home",
    render: () => `
    <coffee-bag src="/models/coffee_bag.glb" decal="/images/kiln.png" decal-face="front" decal-scale-x="0.85" decal-scale-y="0.9" decal-offset-x="0" decal-offset-y="0">
        <div class="intro-steps"><h3 class="first">Premium Roasts.</h3></div>
        <div class="intro-steps"><h3 class="second">Made in USA.</h3></div>
    </coffee-bag>

    <section class="hero hero--overlay">
      <h1 class="hero-title">Slow-roasted, small-batch coffee</h1>
      <p class="hero-subtitle">
        Kiln Coffee roasts in tiny batches so every cup lands fresh,
        balanced, and unmistakably yours.
      </p>
      <a href="#menu" class="btn">Explore the menu</a>
    </section>
  `,
};
