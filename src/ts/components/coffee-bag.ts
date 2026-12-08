import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeInOut = (t: number) =>
    t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

type CamKey = [number, number, number];

class CoffeeBag extends HTMLElement {
    static observedAttributes = ["src"];

    private renderer: THREE.WebGLRenderer | null = null;
    private readonly scene = new THREE.Scene();
    private readonly camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
    private model: THREE.Object3D | null = null;
    private canvasHost!: HTMLElement;

    // one camera keyframe per copy step
    private readonly camKeys: CamKey[] = [
        [0, 0, 4],
        [3, 1, 3],
        [0, 2, 3],
        [-3, 0, 4],
    ];

    private raf = 0;
    private visible = false;
    private built = false;

    private readonly io = new IntersectionObserver(
        (e) => (this.visible = e[0].isIntersecting),
    );
    private readonly ro = new ResizeObserver(() => this.resize());

    connectedCallback(): void {
        if (this.built) return;
        this.build();
        this.built = true;
        void this.setup();
    }

    disconnectedCallback(): void {
        cancelAnimationFrame(this.raf);
        this.io.disconnect();
        this.ro.disconnect();
        this.renderer?.dispose();
        this.renderer = null;
        this.built = false;
        this.innerHTML = ""; // clean up on SPA navigation
    }

    private build(): void {
        this.classList.add("coffee-bag");

        const stage = document.createElement("div");
        stage.className = "product-stage";
        this.canvasHost = document.createElement("div");
        this.canvasHost.className = "coffee-bag-canvas";
        stage.appendChild(this.canvasHost);

        // author-provided children become the copy steps
        const steps = [...this.children] as HTMLElement[];
        const stepsWrap = document.createElement("div");
        stepsWrap.className = "product-steps";
        if (steps.length) {
            for (const s of steps) s.classList.add("step");
            steps.forEach((s) => stepsWrap.appendChild(s));
        } else {
            const spacer = document.createElement("div");
            spacer.className = "cb-spacer";
            stepsWrap.appendChild(spacer);
        }

        this.innerHTML = "";
        this.appendChild(stage);
        this.appendChild(stepsWrap);

        this.io.observe(stage);
        this.ro.observe(this.canvasHost);
    }

    private async setup(): Promise<void> {
        const renderer = new THREE.WebGLRenderer({
            antialias: true,
            alpha: true,
        });
        renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
        this.canvasHost.appendChild(renderer.domElement);
        this.renderer = renderer;

        this.scene.add(new THREE.HemisphereLight(0xffffff, 0x8d6e63, 1.1));
        const key = new THREE.DirectionalLight(0xffffff, 1.3);
        key.position.set(2, 3, 4);
        this.scene.add(key);

        this.resize();
        this.loop();

        const src = this.getAttribute("src");
        if (src)
            this.load(src).catch((e) =>
                console.error(`coffee-bag "${src}"`, e),
            );
    }

    attributeChangedCallback(
        _n: string,
        oldV: string | null,
        val: string | null,
    ): void {
        if (this.renderer && val && val !== oldV) {
            this.load(val).catch((e) =>
                console.error(`coffee-bag "${val}"`, e),
            );
        }
    }

    private async load(url: string): Promise<void> {
        const gltf = await new GLTFLoader().loadAsync(url);
        this.model?.remove();
        this.model = gltf.scene;
        this.fit(this.model);
        this.scene.add(this.model);
    }

    private fit(obj: THREE.Object3D): void {
        const box = new THREE.Box3().setFromObject(obj);
        const maxDim =
            Math.max(...box.getSize(new THREE.Vector3()).toArray()) || 1;
        obj.scale.setScalar(2.2 / maxDim);
        const c = new THREE.Box3()
            .setFromObject(obj)
            .getCenter(new THREE.Vector3());
        obj.position.sub(c);
    }

    private progress(): number {
        const r = this.getBoundingClientRect();
        return clamp01(-r.top / Math.max(1, r.height - innerHeight));
    }

    private apply(p: number): void {
        const seg = easeInOut(p) * (this.camKeys.length - 1);
        const i = Math.min(this.camKeys.length - 2, Math.floor(seg));
        const t = seg - i;
        const [ax, ay, az] = this.camKeys[i];
        const [bx, by, bz] = this.camKeys[i + 1];
        this.camera.position.set(
            lerp(ax, bx, t),
            lerp(ay, by, t),
            lerp(az, bz, t),
        );
        this.camera.lookAt(0, 0, 0);
        if (this.model) this.model.rotation.y = p * Math.PI * 2;
    }

    private resize(): void {
        if (!this.renderer || !this.canvasHost) return;
        const w = this.canvasHost.clientWidth || 1;
        const h = this.canvasHost.clientHeight || innerHeight;
        this.renderer.setSize(w, h, false);
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
    }

    private loop = (): void => {
        if (this.visible) {
            this.apply(this.progress());
            this.renderer?.render(this.scene, this.camera);
        }
        this.raf = requestAnimationFrame(this.loop);
    };
}

customElements.define("coffee-bag", CoffeeBag);
