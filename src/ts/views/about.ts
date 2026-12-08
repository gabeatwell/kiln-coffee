import type { Route } from "../router";

export const about: Route = {
    path: "/about",
    title: "About",
    render: () => `
    <h2 class="section-title">About us</h2>
    <div class="prose">
      <p>We started Kiln with a simple idea: great coffee shouldn't be
      complicated, just cared for.</p>
      <p>Every bean is sourced responsibly, roasted on-site, and served by
      people who actually like making it.</p>
    </div>
  `,
};
