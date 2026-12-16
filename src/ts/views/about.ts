import type { Route } from "../router";

export const about: Route = {
    target: "about",
    title: "About",
    render: () => `
    <section class="about-page">
        <h2 class="section-title about">About</h2>
        <div class="prose">
        <div class="space"></div>
        <p class="indent">We started Kiln with a simple idea: great coffee shouldn't be
            complicated, just cared for. Every bean is sourced responsibly, roasted on-site, and served by
            people who actually like making it.</p>

            <h3>Our craft</h3>
            <p class="indent">We roast in small batches, so we can taste every profile and pull the
            ones that don't make the cut. It means less volume and a lot more flavor.</p>

            <h3>Where we source</h3>
            <p class="indent">We work directly with a handful of farms and co-ops, paying above
            fair-trade rates and keeping relationships year after year — not just
            when the market's kind.</p>

            <h3>What you'll taste</h3>
            <p class="indent">Balanced, honest cups: chocolate and stone-fruit through the middle,
            a clean finish, never burnt. If it needs a syrup to enjoy it, we roasted
            it wrong.</p>
        </div>
    </section>
  `,
};
