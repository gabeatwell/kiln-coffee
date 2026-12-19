export const SITE_URL = "https://kiln-coffee-ten.vercel.app";

const BRAND = "Kiln Coffee";
const DEFAULT_TITLE = "Kiln Coffee - Slow-Roasted, Small-Batch Coffee";
const DEFAULT_DESC =
    "Kiln Coffee roasts in tiny batches so every cup lands fresh, balanced, " +
    "and unmistakably yours. Order online or visit the roastery.";
const OG_IMAGE = `${SITE_URL}/images/coffee-shop.webp`;

interface SectionMeta {
    title: string;
    description: string;
}

// one url for site preview
const SECTION_META: Record<string, SectionMeta> = {
    home: { title: DEFAULT_TITLE, description: DEFAULT_DESC },
    menu: {
        title: `Menu - ${BRAND}`,
        description:
            "Espresso, cortado, pour over, cold brew and more. See what Kiln is pouring today.",
    },
    about: {
        title: `About - ${BRAND}`,
        description:
            "Small-batch roasting, direct farm relationships, and honest, balanced coffee.",
    },
};

/* low-level dom helpers */
function setMeta(
    attr: "name" | "property",
    key: string,
    content: string,
): void {
    let el = document.head.querySelector<HTMLMetaElement>(
        `meta[${attr}="${key}"]`,
    );
    if (!el) {
        el = document.createElement("meta");
        el.setAttribute(attr, key);
        document.head.appendChild(el);
    }
    el.setAttribute("content", content);
}

function setLink(
    rel: string,
    href: string,
    extra: Record<string, string> = {},
): void {
    const sel = `link[rel="${rel}"]` + (extra.as ? `[as="${extra.as}"]` : "");
    let el = document.head.querySelector<HTMLLinkElement>(sel);
    if (!el) {
        el = document.createElement("link");
        el.setAttribute("rel", rel);
        document.head.appendChild(el);
    }
    el.setAttribute("href", href);
    for (const [k, v] of Object.entries(extra)) el.setAttribute(k, v);
}

function setJsonLd(id: string, data: object): void {
    let el = document.getElementById(id) as HTMLScriptElement | null;
    if (!el) {
        el = document.createElement("script");
        el.id = id;
        el.type = "application/ld+json";
        document.head.appendChild(el);
    }
    el.textContent = JSON.stringify(data);
}

/* structured data */
function businessSchema(): object {
    return {
        "@context": "https://schema.org",
        "@type": "CafeOrCoffeeShop",
        "@id": `${SITE_URL}/#business`,
        name: BRAND,
        url: SITE_URL,
        logo: `${SITE_URL}/images/coffee-logo.png`,
        image: OG_IMAGE,
        description: DEFAULT_DESC,
        priceRange: "$$",
        currenciesAccepted: "USD",
        paymentAccepted: "Cash, Credit Card, Mobile",
        servesCuisine: ["Coffee", "Espresso", "Pastry"],
        menu: `${SITE_URL}/#menu`,
        // TODO: fill in before relying on this for local SEO.
        telephone: "",
        address: {
            "@type": "PostalAddress",
            streetAddress: "",
            addressLocality: "",
            addressRegion: "",
            postalCode: "",
            addressCountry: "US",
        },
        geo: { "@type": "GeoCoordinates", latitude: "", longitude: "" },
        openingHoursSpecification: [
            {
                "@type": "OpeningHoursSpecification",
                dayOfWeek: [
                    "Monday",
                    "Tuesday",
                    "Wednesday",
                    "Thursday",
                    "Friday",
                ],
                opens: "07:00",
                closes: "17:00",
            },
            {
                "@type": "OpeningHoursSpecification",
                dayOfWeek: ["Saturday", "Sunday"],
                opens: "08:00",
                closes: "16:00",
            },
        ],
        sameAs: [
            /* social profile URLs: https://instagram.com/..., https://x.com/... */
        ],
    };
}

/* public api's */
export function initSeo(): void {
    document.documentElement.lang = "en";

    setMeta("name", "description", DEFAULT_DESC);
    setMeta(
        "name",
        "robots",
        "index, follow, max-image-preview:large, max-snippet:-1",
    );
    setMeta("name", "theme-color", "#242424");

    // Open Graph
    setMeta("property", "og:type", "website");
    setMeta("property", "og:site_name", BRAND);
    setMeta("property", "og:locale", "en_US");
    setMeta("property", "og:url", SITE_URL + "/");
    setMeta("property", "og:image", OG_IMAGE);
    setMeta("property", "og:image:width", "1200");
    setMeta("property", "og:image:height", "630");
    setMeta(
        "property",
        "og:image:alt",
        "Kiln Coffee — slow-roasted small batches",
    );
    // og:title / og:description are set by setActiveSectionMeta below.

    // Twitter/X
    setMeta("name", "twitter:card", "summary_large_image");
    setMeta("name", "twitter:image", OG_IMAGE);

    setLink("canonical", SITE_URL + "/");
    // Preload the social image so crawlers that fetch it are faster.
    setLink("preload", OG_IMAGE, { as: "image" });

    setJsonLd("ld-business", businessSchema());

    setActiveSectionMeta("home");
}

export function setActiveSectionMeta(id: string): void {
    const meta = SECTION_META[id] ?? SECTION_META.home;
    document.title = meta.title;
    setMeta("name", "description", meta.description);
    setMeta("property", "og:title", meta.title);
    setMeta("property", "og:description", meta.description);
    setMeta("name", "twitter:title", meta.title);
    setMeta("name", "twitter:description", meta.description);
}
