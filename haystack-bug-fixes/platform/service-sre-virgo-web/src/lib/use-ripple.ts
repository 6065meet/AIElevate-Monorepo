import { useCallback, useRef } from "react";

export function useRipple<T extends HTMLElement = HTMLElement>() {
  const ref = useRef<T>(null);

  const createRipple = useCallback((e: React.MouseEvent<T>) => {
    const element = ref.current;
    if (!element) return;

    // Respect reduced motion
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersReducedMotion) return;

    const rect = element.getBoundingClientRect();
    const diameter = Math.max(rect.width, rect.height);
    const radius = diameter / 2;

    const ripple = document.createElement("span");
    ripple.style.width = ripple.style.height = `${diameter}px`;
    ripple.style.left = `${e.clientX - rect.left - radius}px`;
    ripple.style.top = `${e.clientY - rect.top - radius}px`;
    ripple.className = "ripple-effect";

    // Remove any existing ripple before adding new one
    const existingRipple = element.querySelector(".ripple-effect");
    if (existingRipple) existingRipple.remove();

    element.appendChild(ripple);

    // Cleanup after animation completes (900ms)
    setTimeout(() => ripple.remove(), 900);
  }, []);

  return { ref, createRipple };
}
