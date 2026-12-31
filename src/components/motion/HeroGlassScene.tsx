"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Generates a tasteful procedural abstract texture on an offscreen canvas
 * (used when no supplied restaurant photography is present).
 */
function createAbstractCardTexture(
  THREE: typeof import("three"),
  variant: number
) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 640;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 512, 640);
    if (variant === 0) {
      grad.addColorStop(0, "#1c2b27");
      grad.addColorStop(1, "#255e52");
    } else if (variant === 1) {
      grad.addColorStop(0, "#1b2220");
      grad.addColorStop(1, "#2f4741");
    } else {
      grad.addColorStop(0, "#232726");
      grad.addColorStop(1, "#3b5750");
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 640);

    // Subtle architectural grid lines
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.lineWidth = 1.5;
    for (let y = 64; y < 640; y += 64) {
      ctx.beginPath();
      ctx.moveTo(36, y);
      ctx.lineTo(476, y);
      ctx.stroke();
    }

    // Minimalist geometric arc
    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(256, 320, 120 - variant * 18, 0, Math.PI * 1.5);
    ctx.stroke();

    // Crisp label
    ctx.fillStyle = "rgba(255,255,255,0.72)";
    ctx.font = "500 22px sans-serif";
    const labels = ["POS & KDS", "Floor & Bookings", "Live Insights"];
    ctx.fillText(labels[variant % labels.length], 44, 570);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function StaticGlassFallback() {
  return (
    <div
      aria-hidden="true"
      className="relative h-[320px] md:h-[400px] w-full flex items-center justify-center"
    >
      {[
        { rot: "-10deg", tx: "-28px", ty: "10px", bg: "from-[#1c2b27] to-[#255e52]" },
        { rot: "0deg", tx: "0px", ty: "0px", bg: "from-[#1b2220] to-[#2f4741]" },
        { rot: "10deg", tx: "28px", ty: "12px", bg: "from-[#232726] to-[#3b5750]" },
      ].map((card, i) => (
        <div
          key={i}
          style={{
            transform: `translate(${card.tx}, ${card.ty}) rotate(${card.rot})`,
          }}
          className={`absolute h-[260px] w-[190px] rounded-[16px] border border-white/20 bg-gradient-to-br ${card.bg} shadow-xl backdrop-blur-sm`}
        />
      ))}
    </div>
  );
}

export function HeroGlassScene() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      const raf = requestAnimationFrame(() => setFallback(true));
      return () => cancelAnimationFrame(raf);
    }

    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    let rafId = 0;
    let isVisible = true;
    let cleanupFn: (() => void) | null = null;

    // Defer WebGL setup until after text & primary content paint
    const startTimer = setTimeout(async () => {
      if (disposed || !container) return;
      try {
        const THREE = await import("three");
        if (disposed) return;

        const width = container.clientWidth || 440;
        const height = container.clientHeight || 400;

        const renderer = new THREE.WebGLRenderer({
          antialias: true,
          alpha: true,
          powerPreference: "high-performance",
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(width, height);
        container.innerHTML = "";
        container.appendChild(renderer.domElement);

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
        camera.position.set(0, 0, 7.2);

        const ambient = new THREE.AmbientLight(0xffffff, 1.1);
        scene.add(ambient);

        const keyLight = new THREE.DirectionalLight(0xeef6f4, 1.8);
        keyLight.position.set(3, 4, 5);
        scene.add(keyLight);

        const rimLight = new THREE.DirectionalLight(0x88b5aa, 1.1);
        rimLight.position.set(-4, -2, 3);
        scene.add(rimLight);

        // Rounded glass card geometry via ExtrudeGeometry
        const cardW = 1.9;
        const cardH = 2.55;
        const r = 0.14;
        const shape = new THREE.Shape();
        shape.moveTo(-cardW / 2 + r, -cardH / 2);
        shape.lineTo(cardW / 2 - r, -cardH / 2);
        shape.quadraticCurveTo(cardW / 2, -cardH / 2, cardW / 2, -cardH / 2 + r);
        shape.lineTo(cardW / 2, cardH / 2 - r);
        shape.quadraticCurveTo(cardW / 2, cardH / 2, cardW / 2 - r, cardH / 2);
        shape.lineTo(-cardW / 2 + r, cardH / 2);
        shape.quadraticCurveTo(-cardW / 2, cardH / 2, -cardW / 2, cardH / 2 - r);
        shape.lineTo(-cardW / 2, -cardH / 2 + r);
        shape.quadraticCurveTo(-cardW / 2, -cardH / 2, -cardW / 2 + r, -cardH / 2);

        const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
          depth: 0.045,
          bevelEnabled: true,
          bevelThickness: 0.012,
          bevelSize: 0.012,
          bevelSegments: 2,
        });
        extrudeGeo.center();

        const group = new THREE.Group();
        scene.add(group);

        const fanSpecs = [
          { x: -0.95, y: -0.08, z: -0.35, rz: 0.19, ry: 0.22 },
          { x: 0.0, y: 0.04, z: 0.0, rz: 0.0, ry: 0.08 },
          { x: 0.95, y: -0.06, z: -0.25, rz: -0.19, ry: -0.12 },
        ];

        const textures = fanSpecs.map((_, idx) => createAbstractCardTexture(THREE, idx));
        const cards = fanSpecs.map((spec, idx) => {
          const mat = new THREE.MeshPhysicalMaterial({
            map: textures[idx],
            roughness: 0.18,
            metalness: 0.08,
            transmission: 0.15,
            transparent: true,
            opacity: 0.94,
            clearcoat: 0.8,
            clearcoatRoughness: 0.15,
          });
          const mesh = new THREE.Mesh(extrudeGeo, mat);
          mesh.position.set(spec.x, spec.y, spec.z);
          mesh.rotation.set(0, spec.ry, spec.rz);

          // Crisp edge highlight
          const edges = new THREE.EdgesGeometry(extrudeGeo, 25);
          const line = new THREE.LineSegments(
            edges,
            new THREE.LineBasicMaterial({
              color: 0xd9eae5,
              transparent: true,
              opacity: 0.38,
            })
          );
          mesh.add(line);
          group.add(mesh);
          return { mesh, base: spec };
        });

        let pointerX = 0;
        let pointerY = 0;
        const onPointerMove = (e: PointerEvent) => {
          const rect = container.getBoundingClientRect();
          pointerX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
          pointerY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
        };
        container.addEventListener("pointermove", onPointerMove, { passive: true });

        const observer = new IntersectionObserver(
          (entries) => {
            isVisible = entries[0]?.isIntersecting ?? true;
          },
          { threshold: 0.05 }
        );
        observer.observe(container);

        const onResize = () => {
          if (!container) return;
          const w = container.clientWidth || 440;
          const h = container.clientHeight || 400;
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        };
        window.addEventListener("resize", onResize);

        const clock = new THREE.Clock();
        const renderLoop = () => {
          if (disposed) return;
          rafId = requestAnimationFrame(renderLoop);
          if (!isVisible || document.hidden) return;

          const t = clock.getElapsedTime();
          group.rotation.y += ((pointerX * 0.14) - group.rotation.y) * 0.05;
          group.rotation.x += ((-pointerY * 0.08) - group.rotation.x) * 0.05;

          cards.forEach(({ mesh, base }, i) => {
            mesh.position.y = base.y + Math.sin(t * 0.8 + i * 1.1) * 0.05;
          });

          renderer.render(scene, camera);
        };
        renderLoop();

        cleanupFn = () => {
          cancelAnimationFrame(rafId);
          observer.disconnect();
          window.removeEventListener("resize", onResize);
          container.removeEventListener("pointermove", onPointerMove);
          textures.forEach((t) => t.dispose());
          extrudeGeo.dispose();
          renderer.dispose();
        };
      } catch {
        if (!disposed) setFallback(true);
      }
    }, 120);

    return () => {
      disposed = true;
      clearTimeout(startTimer);
      cleanupFn?.();
    };
  }, []);

  if (fallback) {
    return <StaticGlassFallback />;
  }

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="relative h-[320px] md:h-[420px] w-full"
    >
      <StaticGlassFallback />
    </div>
  );
}
