"use client";

import { useEffect } from "react";

export default function PageMotion() {
  useEffect(() => {
    const page = document.getElementById("imperial-home");
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!page || !window.IntersectionObserver || !Element.prototype.animate)
      return;

    const seen = new WeakSet<Element>();
    const active = new Set<Animation>();
    const delays = new Map<Element, number>();
    for (const element of page.querySelectorAll("[data-reveal]")) {
      if (element.hasAttribute("data-reveal-sequence")) {
        [...element.children].forEach((item, index) => {
          delays.set(item, (index % 4) * 60);
        });
      } else {
        delays.set(element, 0);
      }
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          if (!isIntersecting || preference.matches) continue;

          observer.unobserve(target);
          seen.add(target);
          const animation = target.animate(
            [
              { transform: "translateY(22px)", opacity: 0.6 },
              { transform: "translateY(0)", opacity: 1 },
            ],
            {
              duration: 630,
              delay: delays.get(target),
              easing: "cubic-bezier(0.22, 1, 0.36, 1)",
              fill: "backwards",
            },
          );
          active.add(animation);
          const forget = () => active.delete(animation);
          animation.addEventListener("finish", forget, { once: true });
          animation.addEventListener("cancel", forget, { once: true });
        }
      },
      { rootMargin: "0px 0px -7% 0px" },
    );

    function syncPreference() {
      if (preference.matches) {
        observer.disconnect();
        for (const animation of active) animation.cancel();
        active.clear();
        return;
      }

      for (const element of delays.keys()) {
        if (!seen.has(element)) observer.observe(element);
      }
    }

    syncPreference();
    preference.addEventListener("change", syncPreference);

    return () => {
      observer.disconnect();
      for (const animation of active) animation.cancel();
      preference.removeEventListener("change", syncPreference);
    };
  }, []);

  return null;
}
