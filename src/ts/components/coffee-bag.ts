import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const easeInOut = (t: number) =>
    t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

class CoffeeBag extends HTMLElement {
    static observedAttributes = [
        "src",
        "decal",
        "decal-face",
        "decal-scale",
        "decal-scale-x",
        "decal-scale-y",
        "decal-offset-x",
        "decal-offset-y",
    ];

    private root = new THREE.Group();
    private renderer: THREE.WebGLRenderer | null = null;
    private readonly scene = new THREE.Scene();
    private readonly camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
    private model: THREE.Object3D | null = null;
    private decal: THREE.Mesh | null = null;
    private canvasHost!: HTMLElement;
    // private side = "";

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

        this.camera.position.set(0, 0, 4);
        this.camera.lookAt(0, 0, 0);

        this.resize();
        this.loop();

        const src = this.getAttribute("src");
        if (src)
            this.load(src).catch((e) =>
                console.error(`coffee-bag "${src}"`, e),
            );
    }

    attributeChangedCallback(
        n: string,
        oldV: string | null,
        val: string | null,
    ): void {
        if (!val || val === oldV || !this.renderer) return;
        if (n === "src") {
            this.load(val).catch((e) =>
                console.error(`coffee-bag "${val}"`, e),
            );
        } else if (this.model) {
            this.applyDecal().catch((e) =>
                console.error("coffee-bag decal", e),
            );
        }
    }

    private async load(url: string): Promise<void> {
        const gltf = await new GLTFLoader().loadAsync(url);
        this.disposeDecal();
        this.model?.remove();
        this.model = gltf.scene;
        this.fit(this.model);
        this.root.add(this.model);
        this.scene.add(this.root);
        this.scene.updateMatrixWorld(true);
        try {
            await this.applyDecal();
        } catch (e) {
            console.error(
                `coffee-bag decal "${this.getAttribute("decal") ?? "/images/kiln.png"}"`,
                e,
            );
        }
    }

    private fit(obj: THREE.Object3D): void {
        const box = new THREE.Box3().setFromObject(obj);
        const maxDim =
            Math.max(...box.getSize(new THREE.Vector3()).toArray()) || 1;
        obj.scale.setScalar(1.5 / maxDim);
        const c = new THREE.Box3()
            .setFromObject(obj)
            .getCenter(new THREE.Vector3());
        obj.position.sub(c);
    }

    private async applyDecal(): Promise<void> {
        if (!this.model || !this.renderer) return;

        const url = this.getAttribute("decal") ?? "/images/kiln.png";
        const texture = await new THREE.TextureLoader().loadAsync(url);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.center.set(0.5, 0.5);
        texture.anisotropy = this.renderer.capabilities.getMaxAnisotropy();

        const box = new THREE.Box3().setFromObject(this.model);
        // const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const hx = size.x / 2;
        const hy = size.y / 2;
        const hz = size.z / 2;

        const face = this.getAttribute("decal-face") ?? "front";
        let normalWorld: THREE.Vector3;
        let orientation: THREE.Euler;
        let baseW: number;
        let baseH: number;
        let faceDist: number;

        switch (face) {
            case "back":
                normalWorld = new THREE.Vector3(0, 0, -1);
                orientation = new THREE.Euler(0, Math.PI, 0);
                baseW = size.x;
                baseH = size.y;
                faceDist = hz;
                break;
            case "right":
                normalWorld = new THREE.Vector3(1, 0, 0);
                orientation = new THREE.Euler(0, Math.PI / 2, 0);
                baseW = size.z;
                baseH = size.y;
                faceDist = hx;
                break;
            case "left":
                normalWorld = new THREE.Vector3(-1, 0, 0);
                orientation = new THREE.Euler(0, -Math.PI / 2, 0);
                baseW = size.z;
                baseH = size.y;
                faceDist = hx;
                break;
            case "top":
                normalWorld = new THREE.Vector3(0, 1, 0);
                orientation = new THREE.Euler(-Math.PI / 2, 0, 0);
                baseW = size.x;
                baseH = size.z;
                faceDist = hy;
                break;
            case "bottom":
                normalWorld = new THREE.Vector3(0, -1, 0);
                orientation = new THREE.Euler(Math.PI / 2, 0, 0);
                baseW = size.x;
                baseH = size.z;
                faceDist = hy;
                break;
            case "front":
            default:
                normalWorld = new THREE.Vector3(0, 0, 1);
                orientation = new THREE.Euler(0, 0, 0);
                baseW = size.x;
                baseH = size.y;
                faceDist = hz;
                break;
        }

        const sx = Number(this.getAttribute("decal-scale-x") ?? 0.7);
        const sy = Number(this.getAttribute("decal-scale-y") ?? 0.7);

        const geometry = new THREE.PlaneGeometry(baseW * sx, baseH * sy);
        const material = new THREE.MeshBasicMaterial({
            map: texture,
            transparent: true,
            depthTest: false,
            side: THREE.DoubleSide,
        });

        this.disposeDecal();

        const decal = new THREE.Mesh(geometry, material);
        const offX = Number(this.getAttribute("decal-offset-x") ?? 0);
        const offY = Number(this.getAttribute("decal-offset-y") ?? 0);
        decal.frustumCulled = false;

        const local = box
            .clone()
            .applyMatrix4(this.model.matrixWorld.clone().invert());
        const lc = local.getCenter(new THREE.Vector3());
        const ls = local.getSize(new THREE.Vector3());
        const nLocal = normalWorld
            .clone()
            .applyQuaternion(
                this.model.getWorldQuaternion(new THREE.Quaternion()).invert(),
            );
        decal.position.copy(lc.clone().addScaledVector(nLocal, ls.z / 2));
        decal.position.y -= 0.15;

        decal.quaternion.setFromEuler(orientation);
        decal.rotateX(Math.PI);
        decal.rotateZ(Math.PI);
        decal.translateX(offX);
        decal.translateY(offY);

        this.root.add(decal);
        this.decal = decal;
    }

    private disposeDecal(): void {
        if (!this.decal) return;
        this.decal.removeFromParent();
        this.decal.geometry.dispose();
        (this.decal.material as THREE.Material).dispose();
        this.decal = null;
    }

    private progress(): number {
        const r = this.getBoundingClientRect();
        return clamp01(-r.top / Math.max(1, r.height - innerHeight));
    }

    private apply(p: number): void {
        const e = easeInOut(p);
        const dir = p - 0.5; // -0.5..0.5

        // normalized horizontal target: -1 = left, 0 = center, +1 = right
        const nx = this.keyframe(p, [
            [0, 0],
            [0.5, 1],
            [1, -1],
        ]);
        const side = this.sideOffset() * 0.55;

        // gentle sway/tilt/dolly + travel to the sides (front-on)
        this.root.rotation.y =
            THREE.MathUtils.degToRad(22) * Math.sin(e * Math.PI * 2) * 0.6 +
            dir * 0.6;
        this.root.rotation.x = 0.18 * (0.5 - e);
        this.root.rotation.z = nx * 0.06;
        this.root.position.x = nx * side;
        this.root.position.y = THREE.MathUtils.lerp(0.25, -0.25, e);
        this.root.position.z = THREE.MathUtils.lerp(0.0, 0.5, e); // slight push-in
    }

    private keyframe(p: number, stops: [number, number][]): number {
        if (p <= stops[0][0]) return stops[0][1];
        const last = stops[stops.length - 1];
        if (p >= last[0]) return last[1];
        for (let i = 0; i < stops.length - 1; i++) {
            const [a, av] = stops[i];
            const [b, bv] = stops[i + 1];
            if (p <= b) {
                const t = easeInOut((p - a) / (b - a));
                return av + (bv - av) * t;
            }
        }
        return last[1];
    }

    /** Half-frustum width at the model's distance → world units to reach a screen edge. */
    private sideOffset(): number {
        const d = this.camera.position.z || 4;
        const halfH =
            d * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
        return halfH * this.camera.aspect;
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
