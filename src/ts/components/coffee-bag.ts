import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DecalGeometry } from "three/addons/geometries/DecalGeometry.js";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

gsap.registerPlugin(ScrollTrigger);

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
    private tl?: gsap.core.Timeline;
    private menuItems: HTMLElement[] = [];
    private textTweens: (gsap.core.Tween | gsap.core.Timeline)[] = [];
    private mm?: gsap.MatchMedia;
    private envTexture: THREE.Texture | null = null;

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
        this.textTweens.forEach((t) => t.scrollTrigger?.kill());
        this.textTweens.forEach((t) => t.kill());
        this.textTweens = [];
        this.tl?.scrollTrigger?.kill();
        this.tl?.kill();
        this.tl = undefined;
        ScrollTrigger.getAll().forEach((st) => {
            if (this.menuItems.includes(st.trigger as HTMLElement)) st.kill();
        });
        this.menuItems = [];

        cancelAnimationFrame(this.raf);
        this.io.disconnect();
        this.ro.disconnect();

        this.disposeDecal();
        this.model?.traverse((o) => {
            const m = o as THREE.Mesh;
            if (!m.isMesh) return;
            m.geometry?.dispose();
            const mats = Array.isArray(m.material) ? m.material : [m.material];
            mats.forEach((mat) => {
                const mm = mat as THREE.MeshStandardMaterial;
                mm.map?.dispose();
                mm.normalMap?.dispose();
                mm.roughnessMap?.dispose();
                mm.dispose();
            });
        });
        this.model?.remove();

        this.scene.environment = null;
        this.envTexture?.dispose();
        this.envTexture = null;
        this.renderer?.dispose();
        this.renderer = null;
        this.built = false;
        this.innerHTML = "";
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

        this.scene.add(new THREE.HemisphereLight(0xffffff, 0x8d6e63, 0.6));

        const key = new THREE.DirectionalLight(0xffffff, 1.6);
        key.position.set(2, 3, 4);
        this.scene.add(key);

        // rim light behind bag
        const rim = new THREE.DirectionalLight(0xc287eb, 2.2);
        rim.position.set(-3, 2, -4);
        this.scene.add(rim);

        // image-based lighting - RoomEnvironment + PBREM
        const pmrem = new THREE.PMREMGenerator(this.renderer);
        this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        this.scene.environment = this.envTexture;
        pmrem.dispose();

        // tone mapping so highlights roll off instead of clipping flat
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.1;
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;

        this.camera.position.set(0, 0, 4.6);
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
            this.buildScroll();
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
        const model = this.model;

        const url = this.getAttribute("decal") ?? "/images/kiln.png";
        const texture = await new THREE.TextureLoader().loadAsync(url);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = this.renderer.capabilities.getMaxAnisotropy();

        // measure with the scroll animation's transform removed, so the
        // numbers are in root space (the same space the decal lives in).
        // apply() overwrites these again on the next frame.
        this.root.position.set(0, 0, 0);
        this.root.rotation.set(0, 0, 0);
        this.root.updateMatrixWorld(true);

        let bag: THREE.Mesh | null = null;
        model.traverse((o) => {
            if (!bag && (o as THREE.Mesh).isMesh) bag = o as THREE.Mesh;
        });
        if (!bag) return;
        const bagMesh = bag as THREE.Mesh;

        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());

        // n = outward face normal, orientation = projector rotation
        // (DecalGeometry projects along the orientation's local Z axis)
        const face = this.getAttribute("decal-face") ?? "front";
        const faces: Record<
            string,
            [THREE.Vector3, THREE.Euler, number, number]
        > = {
            front: [
                new THREE.Vector3(0, 0, 1),
                new THREE.Euler(0, 0, 0),
                size.x,
                size.y,
            ],
            back: [
                new THREE.Vector3(0, 0, -1),
                new THREE.Euler(0, Math.PI, 0),
                size.x,
                size.y,
            ],
            right: [
                new THREE.Vector3(1, 0, 0),
                new THREE.Euler(0, Math.PI / 2, 0),
                size.z,
                size.y,
            ],
            left: [
                new THREE.Vector3(-1, 0, 0),
                new THREE.Euler(0, -Math.PI / 2, 0),
                size.z,
                size.y,
            ],
            top: [
                new THREE.Vector3(0, 1, 0),
                new THREE.Euler(-Math.PI / 2, 0, 0),
                size.x,
                size.z,
            ],
            bottom: [
                new THREE.Vector3(0, -1, 0),
                new THREE.Euler(Math.PI / 2, 0, 0),
                size.x,
                size.z,
            ],
        };
        const [n, orientation, baseW, baseH] = faces[face] ?? faces.front;

        const sx = Number(this.getAttribute("decal-scale-x") ?? 0.7);
        const sy = Number(this.getAttribute("decal-scale-y") ?? 0.7);
        const offX = Number(this.getAttribute("decal-offset-x") ?? 0);
        const offY = Number(this.getAttribute("decal-offset-y") ?? 0);

        const q = new THREE.Quaternion().setFromEuler(orientation);
        const aim = center
            .clone()
            .add(new THREE.Vector3(offX, offY, 0).applyQuaternion(q));

        const depth = n.clone().multiply(size).length();
        const ray = new THREE.Raycaster(
            aim.clone().addScaledVector(n, depth),
            n.clone().negate(),
        );
        const hit = ray.intersectObject(bagMesh, false)[0];
        const point = hit
            ? hit.point
            : aim.clone().addScaledVector(n, depth / 2);

        // only project onto triangles that face outward on this side,
        const facing = this.facingSubset(bagMesh, n);

        const geometry = new DecalGeometry(
            facing,
            point,
            orientation,
            new THREE.Vector3(baseW * sx, baseH * sy, depth),
        );
        facing.geometry.dispose();

        const bagMat = (
            Array.isArray(bagMesh.material)
                ? bagMesh.material[0]
                : bagMesh.material
        ) as THREE.MeshStandardMaterial;

        const material = new THREE.MeshStandardMaterial({
            map: texture,
            transparent: true,
            depthTest: true,
            depthWrite: false,
            roughness: bagMat.roughness ?? 0.5,
            metalness: bagMat.metalness ?? 0,
            polygonOffset: true,
            polygonOffsetFactor: -4,
            polygonOffsetUnits: -4,
        });

        this.disposeDecal();

        const decal = new THREE.Mesh(geometry, material);
        this.root.add(decal);
        this.decal = decal;
    }

    /** copy of the mesh keeping only triangles whose normal points along `dir`. */
    private facingSubset(mesh: THREE.Mesh, dir: THREE.Vector3): THREE.Mesh {
        const src = mesh.geometry.index
            ? mesh.geometry.toNonIndexed()
            : mesh.geometry.clone();
        const pos = src.getAttribute("position");
        const nrm = src.getAttribute("normal");
        const keepPos: number[] = [];
        const keepNrm: number[] = [];
        const a = new THREE.Vector3(),
            b = new THREE.Vector3(),
            c = new THREE.Vector3();
        const fn = new THREE.Vector3();
        for (let i = 0; i < pos.count; i += 3) {
            a.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
            b.fromBufferAttribute(pos, i + 1).applyMatrix4(mesh.matrixWorld);
            c.fromBufferAttribute(pos, i + 2).applyMatrix4(mesh.matrixWorld);
            fn.subVectors(c, b).cross(a.clone().sub(b)).normalize();
            if (fn.dot(dir) <= 0.05) continue;
            for (let k = 0; k < 3; k++) {
                keepPos.push(pos.getX(i + k), pos.getY(i + k), pos.getZ(i + k));
                keepNrm.push(nrm.getX(i + k), nrm.getY(i + k), nrm.getZ(i + k));
            }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute(
            "position",
            new THREE.Float32BufferAttribute(keepPos, 3),
        );
        g.setAttribute("normal", new THREE.Float32BufferAttribute(keepNrm, 3));
        src.dispose();
        const m = new THREE.Mesh(g);
        m.matrixWorld.copy(mesh.matrixWorld);
        m.matrixAutoUpdate = false;
        m.matrix.copy(mesh.matrixWorld);
        return m;
    }

    private disposeDecal(): void {
        if (!this.decal) return;
        this.decal.removeFromParent();
        this.decal.geometry.dispose();
        (this.decal.material as THREE.Material).dispose();
        this.decal = null;
    }

    private menuSide(el: HTMLElement): number {
        const grid = el.parentElement;
        if (!grid) return 0;
        // offsetLeft/offsetWidth ignore CSS transforms, so re-measuring on every
        // refresh stays correct even after GSAP has already applied an xPercent.
        const center = el.offsetLeft + el.offsetWidth / 2;
        return center < grid.clientWidth / 2 ? -100 : 100;
    }

    private buildScroll(): void {
        const side = () => this.sideOffset() * 0.45;

        this.mm?.revert();
        this.mm = gsap.matchMedia();

        this.mm.add("(prefers-reduced-motion: no-preference", () => {
            this.tl = gsap
                .timeline({
                    defaults: { ease: "none" },
                    scrollTrigger: {
                        trigger: this,
                        start: "top top",
                        end: "bottom bottom",
                        scrub: 1,
                        invalidateOnRefresh: true,
                    },
                })
                // model's motion
                .to(this.root.rotation, { y: Math.PI * 2, duration: 1 }, 0)
                .to(this.root.position, { x: side, y: 0.25, duration: 0.5 }, 0)
                .to(
                    this.root.position,
                    { x: () => -side(), y: -0.25, duration: 0.5 },
                    0.5,
                )
                .to(this.root.position, { z: 0.5, duration: 1 }, 0)
                .to(this.root.rotation, { z: Math.PI / -4.2, duration: 1 }, 0)
                // model carries into hero section
                .to(
                    this.root.position,
                    { x: 0, y: -0.3, z: 1.1, duration: 0.5 },
                    0.7,
                )
                .to(
                    this.root.scale,
                    { x: 0.6, y: 0.6, z: 1.25, duration: 0.5 },
                    0.7,
                )
                .to(this.root.rotation, { x: 0.12, duration: 0.5 }, 0.7);

            // menu-item
            const items = gsap.utils.toArray<HTMLElement>(".menu-grid");
            this.menuItems = items;

            if (items.length) {
                gsap.set(items, {
                    xPercent: -200,
                    scale: 1.8,
                });

                ScrollTrigger.batch(items, {
                    start: "top 85%",
                    once: true,
                    onEnter: (batch) =>
                        gsap.to(batch, {
                            xPercent: 0,
                            duration: 0.9,
                            ease: "power2.out",
                            scale: 1,
                            stagger: 0.1,
                            overwrite: true,
                        }),
                });
            }

            // const grid = document.querySelector<HTMLElement>(".menu-grid");
            // if (grid) {
            //     const menuTl = gsap
            //         .timeline({
            //             defaults: { ease: "none" },
            //             scrollTrigger: {
            //                 trigger: grid,
            //                 start: "top 85%",
            //                 end: "top 30%",
            //                 scrub: 1,
            //                 invalidateOnRefresh: true,
            //             },
            //         })
            //         .fromTo(
            //             ".menu-item",
            //             { xPercent: (i, el) => this.menuSide(el as HTMLElement) },
            //             { xPercent: 0 },
            //         );

            //     this.textTweens.push(menuTl);
            // }

            // text animations - no collisions
            gsap.utils.toArray<HTMLElement>(".intro-steps").forEach((step) => {
                const h3 = step.querySelector("h3");
                if (!h3) return;

                const tl = gsap.timeline({
                    defaults: { ease: "none" },
                    scrollTrigger: {
                        trigger: step,
                        start: "top bottom",
                        end: "bottom top",
                        scrub: 1,
                    },
                });

                tl.fromTo(
                    h3,
                    { opacity: 0, yPercent: 12 },
                    {
                        opacity: 1,
                        yPercent: 0,
                        // clipPath: "inset(0 0% 0 0)",
                        duration: 1,
                    },
                ).to(h3, { opacity: 0, duration: 0.4 }, ">");

                this.textTweens.push(tl);
            });
        });
    }

    private modelRadius(): number {
        if (!this.model) return 0;
        const box = new THREE.Box3().setFromObject(this.model);
        const s = box.getSize(new THREE.Vector3());
        return Math.hypot(s.x, s.z) / 2;
    }

    /** Half-frustum width at the model's distance → world units to reach a screen edge. */
    private sideOffset(): number {
        const d = this.camera.position.z || 4;
        const halfH =
            d * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
        const halfW = halfH * this.camera.aspect;

        const modelHalf = this.model ? this.modelRadius() : 0;

        const portrait = this.camera.aspect < 1;
        const margin = portrait ? 0.15 : 0.1;

        return Math.max(0, halfW - modelHalf - margin);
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
        if (this.visible) this.renderer?.render(this.scene, this.camera);

        this.raf = requestAnimationFrame(this.loop);
    };
}

customElements.define("coffee-bag", CoffeeBag);
