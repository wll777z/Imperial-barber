"use client";

import { useEffect, useRef } from "react";

export default function HeroVisual({
  image,
  logo = false,
}: {
  image: string;
  logo?: boolean;
}) {
  const visual = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = visual.current;
    const frame = element?.parentElement;
    if (!element || !frame) return;

    const motion = window.matchMedia(
      "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
    );
    let bounds: DOMRect | undefined;
    let request = 0;

    const tilt = (event: PointerEvent) => {
      if (!motion.matches || event.pointerType === "touch") return;
      const rect = (bounds ??= frame.getBoundingClientRect());
      if (!rect.width || !rect.height) return;

      const x = (event.clientX - rect.left) / rect.width - 0.5;
      const y = (event.clientY - rect.top) / rect.height - 0.5;

      cancelAnimationFrame(request);
      request = requestAnimationFrame(() => {
        frame.style.setProperty("--glow-x", 50 + x * 55 + "%");
        frame.style.setProperty("--glow-y", 50 + y * 55 + "%");
        element.style.transform = `perspective(1000px) rotateX(${-y * 9}deg) rotateY(${x * 11}deg) translate3d(${x * 12}px, ${y * 9}px, 0)`;
      });
    };

    const reset = () => {
      if (!bounds) return;
      cancelAnimationFrame(request);
      bounds = undefined;
      element.style.removeProperty("transform");
      frame.style.removeProperty("--glow-x");
      frame.style.removeProperty("--glow-y");
    };

    frame.addEventListener("pointermove", tilt, { passive: true });
    frame.addEventListener("pointerleave", reset);
    window.addEventListener("scroll", reset, { passive: true });
    window.addEventListener("resize", reset);
    motion.addEventListener("change", reset);

    return () => {
      reset();
      frame.removeEventListener("pointermove", tilt);
      frame.removeEventListener("pointerleave", reset);
      window.removeEventListener("scroll", reset);
      window.removeEventListener("resize", reset);
      motion.removeEventListener("change", reset);
    };
  }, []);

  return (
    <div
      ref={visual}
      className={`hero-visual${logo ? " hero-visual-logo" : ""}`}
    >
      <img
        className={`hero-photo${logo ? " hero-logo" : image === "/images/barbearia/hero-degrade.webp" ? " hero-photo-original" : ""}`}
        src={image}
        alt={
          logo
            ? "Imperial Barber — brasão dourado com J"
            : "Imagem de apresentação da Imperial Barber"
        }
        fetchPriority="high"
      />
    </div>
  );
}
