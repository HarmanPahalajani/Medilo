"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

export type ThreeMomentVariant = "hero" | "estimator" | "providers";

function FallbackSvg({ variant }: { variant: ThreeMomentVariant }) {
  if (variant === "providers") {
    return (
      <svg viewBox="0 0 48 48" className="size-10 shrink-0" aria-hidden="true">
        <rect width="48" height="48" rx="12" fill="#E6F0EF" />
        <polygon points="24,10 35,24 24,38 13,24" fill="#0E4D4B" />
        <circle cx="24" cy="24" r="4" fill="#FF7858" />
      </svg>
    );
  }
  if (variant === "estimator") {
    return (
      <svg viewBox="0 0 180 40" className="h-10 w-44 shrink-0" aria-hidden="true">
        <rect x="4" y="16" width="52" height="8" rx="4" fill="#0E4D4B" />
        <rect x="64" y="14" width="60" height="12" rx="6" fill="#FF7858" />
        <rect x="132" y="16" width="44" height="8" rx="4" fill="#E6F0EF" />
      </svg>
    );
  }
  return (
    <div className="flex h-36 w-full items-center justify-center rounded-xl bg-secondary/70">
      <img src="/medilo-mark.svg" alt="" width={64} height={64} className="size-16" />
    </div>
  );
}

function ThreeMomentCanvas({ variant }: { variant: ThreeMomentVariant }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) {
      setFallback(true);
      return;
    }

    let disposed = false;
    let frameId = 0;
    let cleanupFn: (() => void) | null = null;

    import("three")
      .then((THREE) => {
        if (disposed || !hostRef.current) return;

        let renderer: InstanceType<typeof THREE.WebGLRenderer>;
        try {
          renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
        } catch {
          setFallback(true);
          return;
        }

        const width = host.clientWidth || (variant === "hero" ? 280 : variant === "estimator" ? 176 : 44);
        const height = host.clientHeight || (variant === "hero" ? 144 : 40);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        renderer.setSize(width, height);
        host.innerHTML = "";
        host.appendChild(renderer.domElement);

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 50);
        camera.position.set(0, 0.8, 4.2);

        const keyLight = new THREE.DirectionalLight(0xffffff, 1.5);
        keyLight.position.set(3, 5, 4);
        scene.add(keyLight);
        scene.add(new THREE.AmbientLight(0xe6f0ef, 1.1));

        const group = new THREE.Group();
        const tealMat = new THREE.MeshStandardMaterial({
          color: 0x0e4d4b,
          roughness: 0.35,
          metalness: 0.1,
        });
        const coralMat = new THREE.MeshStandardMaterial({
          color: 0xff7858,
          roughness: 0.32,
          metalness: 0.08,
        });

        const geometries: Array<{ dispose(): void }> = [];

        if (variant === "providers") {
          const oct = new THREE.OctahedronGeometry(0.95, 0);
          geometries.push(oct);
          group.add(new THREE.Mesh(oct, tealMat));
          const core = new THREE.SphereGeometry(0.32, 16, 16);
          geometries.push(core);
          group.add(new THREE.Mesh(core, coralMat));
        } else if (variant === "estimator") {
          const barA = new THREE.BoxGeometry(1.1, 0.45, 0.45);
          const barB = new THREE.BoxGeometry(1.3, 0.62, 0.45);
          geometries.push(barA, barB);
          const mA = new THREE.Mesh(barA, tealMat);
          mA.position.x = -0.7;
          const mB = new THREE.Mesh(barB, coralMat);
          mB.position.x = 0.7;
          group.add(mA, mB);
        } else {
          const torus = new THREE.TorusGeometry(0.78, 0.24, 16, 36);
          const sphere = new THREE.SphereGeometry(0.42, 24, 24);
          geometries.push(torus, sphere);
          const ring = new THREE.Mesh(torus, tealMat);
          ring.rotation.x = 0.35;
          const heart = new THREE.Mesh(sphere, coralMat);
          group.add(ring, heart);
        }

        scene.add(group);

        let visible = true;
        const io = new IntersectionObserver((entries) => {
          visible = entries[0]?.isIntersecting ?? true;
        });
        io.observe(host);

        const renderLoop = (t: number) => {
          if (disposed) return;
          frameId = requestAnimationFrame(renderLoop);
          if (!visible || document.visibilityState !== "visible") return;
          group.rotation.y = t * 0.0007;
          group.position.y = Math.sin(t * 0.0014) * 0.06;
          renderer.render(scene, camera);
        };
        frameId = requestAnimationFrame(renderLoop);

        cleanupFn = () => {
          cancelAnimationFrame(frameId);
          io.disconnect();
          for (const g of geometries) g.dispose();
          tealMat.dispose();
          coralMat.dispose();
          renderer.dispose();
        };
      })
      .catch(() => {
        if (!disposed) setFallback(true);
      });

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      cleanupFn?.();
    };
  }, [variant]);

  if (fallback) return <FallbackSvg variant={variant} />;

  const sizeClass =
    variant === "hero"
      ? "h-36 w-full overflow-hidden rounded-xl bg-secondary/50"
      : variant === "estimator"
        ? "h-10 w-44 shrink-0 overflow-hidden"
        : "size-11 shrink-0 overflow-hidden";

  return (
    <div ref={hostRef} className={sizeClass} aria-hidden="true">
      <FallbackSvg variant={variant} />
    </div>
  );
}

const DynamicThreeMoment = dynamic(() => Promise.resolve(ThreeMomentCanvas), {
  ssr: false,
  loading: () => <FallbackSvg variant="hero" />,
});

export function Medilo3DMoment({ variant }: { variant: ThreeMomentVariant }) {
  return <DynamicThreeMoment variant={variant} />;
}
