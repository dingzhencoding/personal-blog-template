/**
 * Shared page entrance: the gradient backdrop lands first, then [data-reveal]
 * content floats in with a stagger. The layout sets data-page-enter="on" before
 * first paint so nothing flashes; the resume (.rs) runs its own effects and is
 * left untouched.
 */
export function enhancePageEnter(root: HTMLElement): () => void {
  const nodes = Array.from(root.querySelectorAll<HTMLElement>("[data-reveal]"))
    .filter(node => !node.closest(".rs"));
  if (!nodes.length) return () => {};

  const heroes = Array.from(root.querySelectorAll<HTMLElement>("[data-enter-hero]"));
  const heroNodes = new Set<HTMLElement>();
  const heroCounters = new Map<HTMLElement, number>();
  for (const node of nodes) {
    // The captured themes transition [data-reveal] on their own; in-view keeps
    // their transform at rest so only the shared entrance moves the element.
    node.classList.add("in-view");
    const hero = heroes.find(candidate => candidate.contains(node));
    if (hero) {
      heroNodes.add(node);
      const index = heroCounters.get(hero) ?? 0;
      node.style.setProperty("--enter-i", String(Math.min(index, 6)));
      heroCounters.set(hero, index + 1);
    } else {
      node.dataset.revealScroll = "1";
    }
  }

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || typeof IntersectionObserver === "undefined") {
    nodes.forEach(node => node.classList.add("is-in"));
    return () => {};
  }

  const pending = new Set(nodes);
  let rafId = 0;

  const finishIfDone = () => {
    if (pending.size > 0) return;
    observer.disconnect();
    window.removeEventListener("scroll", scheduleSweep);
    window.removeEventListener("resize", scheduleSweep);
  };

  const revealNode = (target: HTMLElement, delayIndex: number) => {
    if (!pending.delete(target)) return;
    if (!heroNodes.has(target)) {
      target.style.setProperty("--enter-i", String(Math.min(delayIndex, 3)));
    }
    target.classList.add("is-in");
    observer.unobserve(target);
  };

  // Sweep any elements currently in view or already scrolled past above the
  // viewport (fast scrollbar jumps can skip IntersectionObserver transitions).
  const sweepVisible = () => {
    rafId = 0;
    const cutoff = window.innerHeight * 0.98;
    let batch = 0;
    for (const target of Array.from(pending)) {
      const rect = target.getBoundingClientRect();
      if ((rect.width === 0 && rect.height === 0) || rect.top > cutoff) continue;
      const alreadyPast = rect.bottom <= 0;
      revealNode(target, alreadyPast ? 0 : batch++);
    }
    finishIfDone();
  };

  const scheduleSweep = () => {
    if (!rafId && pending.size > 0) rafId = window.requestAnimationFrame(sweepVisible);
  };

  const observer = new IntersectionObserver(entries => {
    let scrollBatch = 0;
    for (const entry of entries) {
      const target = entry.target as HTMLElement;
      if (!entry.isIntersecting && entry.boundingClientRect.bottom > 0) continue;
      const alreadyPast = !entry.isIntersecting;
      revealNode(target, alreadyPast ? 0 : scrollBatch++);
    }
    scheduleSweep();
    finishIfDone();
  }, { rootMargin: "0px 0px -2% 0px", threshold: .01 });

  nodes.forEach(node => observer.observe(node));
  window.addEventListener("scroll", scheduleSweep, { passive: true });
  window.addEventListener("resize", scheduleSweep, { passive: true });
  scheduleSweep();

  return () => {
    observer.disconnect();
    window.removeEventListener("scroll", scheduleSweep);
    window.removeEventListener("resize", scheduleSweep);
    if (rafId) window.cancelAnimationFrame(rafId);
  };
}