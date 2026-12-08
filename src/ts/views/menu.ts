import type { Route } from "../router";

interface MenuItem {
    name: string;
    price: string;
    description: string;
}

const items: MenuItem[] = [
    {
        name: "Espresso",
        price: "$3",
        description: "A bright, syrupy double shot.",
    },
    {
        name: "Cortado",
        price: "$4",
        description: "Equal parts espresso and steamed milk.",
    },
    {
        name: "Pour Over",
        price: "$5",
        description: "Single-origin, brewed to order.",
    },
    {
        name: "Cold Brew",
        price: "$5",
        description: "Steeped 18 hours for a smooth finish.",
    },
];

export const menu: Route = {
    path: "/menu",
    title: "Menu",
    render: () => `
    <h2 class="section-title">Menu</h2>
    <div class="menu-grid">
      ${items
          .map(
              (item) => `
        <article class="menu-item">
          <div class="menu-item-top">
            <span class="menu-item-name">${item.name}</span>
            <span class="menu-item-price">${item.price}</span>
          </div>
          <p class="menu-item-desc">${item.description}</p>
        </article>`,
          )
          .join("")}
    </div>
  `,
    onMount: (container) => {
        container.querySelectorAll(".menu-item").forEach((card) => {
            card.addEventListener("click", () =>
                card.classList.toggle("is-selected"),
            );
        });
    },
};
