type SketchKind = "frame" | "hero" | "text";

interface SwarmAgent {
  name: string;
  mark: string;
  icon: string;
  color: string;
  bg: string;
}

const ICON_ROOT = "/sites/yihanglizi-cn-bc4c2f76/shared/tools-app/assets/icons/";

const AGENTS: readonly SwarmAgent[] = [
  { name: "Trae", mark: "T", icon: `${ICON_ROOT}trae-cn.webp`, color: "#22d3ee", bg: "#0c1d24" },
  { name: "Kimi", mark: "K", icon: `${ICON_ROOT}kimi-work.webp`, color: "#a78bfa", bg: "#191229" },
  { name: "MiniMax", mark: "M", icon: `${ICON_ROOT}minimax-code.webp`, color: "#60a5fa", bg: "#0f1a2d" },
  { name: "ZCode", mark: "Z", icon: `${ICON_ROOT}zcode.webp`, color: "#fbbf24", bg: "#231a0a" },
  { name: "Qoder", mark: "Q", icon: `${ICON_ROOT}qoder-cn.webp`, color: "#34d399", bg: "#0c2019" },
  { name: "WorkBuddy", mark: "W", icon: `${ICON_ROOT}workbuddy-cn.webp`, color: "#38bdf8", bg: "#0d1b28" },
];

interface SavedStyle {
  opacity: string;
  clipPath: string;
  transition: string;
}

interface ActiveTask {
  el: HTMLElement;
  kind: SketchKind;
  agent: SwarmAgent;
  saved: SavedStyle;
  startAt: number;
  flyMs: number;
  drawMs: number;
  holdMs: number;
  exitMs: number;
  startX: number;
  startY: number;
  exitX: number;
  exitY: number;
  boxEl: HTMLDivElement;
  dimEl: HTMLSpanElement;
  caretEl: HTMLSpanElement | null;
  cursorEl: HTMLDivElement;
  settled: boolean;
  done: boolean;
}

function easeOutCubic(t: number): number {
  const k = Math.min(1, Math.max(0, t));
  return 1 - Math.pow(1 - k, 3);
}

function easeInOutQuad(t: number): number {
  const k = Math.min(1, Math.max(0, t));
  return k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
}

function neutralizeReveals(root: HTMLElement): void {
  root.setAttribute("data-swarm-enter", "");
  const rsRoot = root.matches(".rs") ? root : root.querySelector<HTMLElement>(".rs");
  if (rsRoot) {
    rsRoot.setAttribute("data-swarm-enter", "");
    if (rsRoot.dataset.effects === "on") {
      rsRoot.dataset.effects = "swarm";
    }
  }
  root.querySelectorAll<HTMLElement>("[data-reveal]").forEach((node) => {
    node.classList.add("in-view", "is-in");
  });
}

function isElementVisible(el: HTMLElement | null): el is HTMLElement {
  if (!el) return false;
  const style = window.getComputedStyle(el);
  if (style.display === "none" || style.visibility === "hidden") return false;
  const rect = el.getBoundingClientRect();
  return rect.width >= 18 && rect.height >= 12;
}

function collectBlogTargets(root: HTMLElement): {
  initial: Array<{ el: HTMLElement; kind: SketchKind }>;
  scrollTargets: Array<{ el: HTMLElement; kind: SketchKind }>;
} {
  const seen = new Set<HTMLElement>();
  const initial: Array<{ el: HTMLElement; kind: SketchKind }> = [];
  const scrollTargets: Array<{ el: HTMLElement; kind: SketchKind }> = [];

  const vh = window.innerHeight || 900;

  const findScope = (selector: string): HTMLElement | null =>
    root.matches(selector) ? root : root.querySelector<HTMLElement>(selector);

  const push = (el: HTMLElement | null, kind: SketchKind, bucket: "auto" | "initial" | "scroll" = "auto") => {
    if (!el || seen.has(el)) return;
    const style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden") return;
    const rect = el.getBoundingClientRect();
    if (rect.width < 18 || rect.height < 12) return;
    seen.add(el);
    const inView = rect.top < vh * 0.96 && rect.bottom > 20;
    if (bucket === "initial" || (bucket === "auto" && inView)) {
      initial.push({ el, kind });
    } else {
      scrollTargets.push({ el, kind });
    }
  };

  // 1) Home — Starry Observatory (.slh, only when visible)
  const slhRoot = findScope(".slh");
  if (isElementVisible(slhRoot)) {
    push(slhRoot.querySelector<HTMLElement>(".slh-bar"), "frame", "initial");
    push(slhRoot.querySelector<HTMLElement>(".slh-eyebrow"), "text", "initial");
    push(slhRoot.querySelector<HTMLElement>(".slh-name"), "text", "initial");
    push(slhRoot.querySelector<HTMLElement>(".slh-subtitle"), "text", "initial");
    push(slhRoot.querySelector<HTMLElement>(".slh-desc"), "text", "initial");
    push(slhRoot.querySelector<HTMLElement>(".slh-actions"), "frame", "initial");
    push(slhRoot.querySelector<HTMLElement>(".slh-hero-meta"), "frame", "initial");
    slhRoot.querySelectorAll<HTMLElement>(".slh-sec-title").forEach((el) => push(el, "text"));
    push(slhRoot.querySelector<HTMLElement>(".galaxy"), "hero");
    push(slhRoot.querySelector<HTMLElement>(".dipper"), "hero");
    push(slhRoot.querySelector<HTMLElement>(".zod"), "hero");
    push(slhRoot.querySelector<HTMLElement>(".slh-foot"), "text");
  }

  // 2) Home — Cyber Wasteland (.wasteland, only when visible)
  const cyberRoot = findScope(".wasteland");
  if (isElementVisible(cyberRoot)) {
    push(cyberRoot.querySelector<HTMLElement>(".hud-bar"), "frame", "initial");
    push(cyberRoot.querySelector<HTMLElement>(".hero-ascii"), "text", "initial");
    push(cyberRoot.querySelector<HTMLElement>(".hero-prompt"), "text", "initial");
    push(cyberRoot.querySelector<HTMLElement>(".terminal-feed"), "frame", "initial");
    push(cyberRoot.querySelector<HTMLElement>(".hero-actions"), "frame", "initial");
    push(cyberRoot.querySelector<HTMLElement>(".hero-right .panel"), "frame", "initial");
    cyberRoot.querySelectorAll<HTMLElement>(".block-title").forEach((el) => push(el, "text"));
    cyberRoot.querySelectorAll<HTMLElement>(".quest-card").forEach((card) => push(card, "frame"));
    push(cyberRoot.querySelector<HTMLElement>(".cyber2048"), "hero");
    push(cyberRoot.querySelector<HTMLElement>(".ticker"), "frame");
    push(cyberRoot.querySelector<HTMLElement>(".vim-bar"), "text");
  }

  // 3) Resume (/resume/)
  const resumeRoot = findScope(".rs");
  if (isElementVisible(resumeRoot)) {
    push(resumeRoot.querySelector<HTMLElement>(".rs-hero"), "hero", "initial");
    push(resumeRoot.querySelector<HTMLElement>(".rs-eyebrow"), "text", "initial");
    push(resumeRoot.querySelector<HTMLElement>(".rs-name"), "text", "initial");
    push(resumeRoot.querySelector<HTMLElement>(".rs-summary"), "text", "initial");
    push(resumeRoot.querySelector<HTMLElement>(".rs-actions"), "frame", "initial");
    push(resumeRoot.querySelector<HTMLElement>(".rs-scroll-hint"), "text", "initial");
    push(resumeRoot.querySelector<HTMLElement>(".rs-pdf-bar"), "frame");
    push(resumeRoot.querySelector<HTMLElement>(".rs-pdf"), "hero");
    push(resumeRoot.querySelector<HTMLElement>(".rs-foot"), "text");
  }

  // 4) Friends (/friends/)
  const friendsRoot = findScope(".friends-page");
  if (isElementVisible(friendsRoot)) {
    push(friendsRoot.querySelector<HTMLElement>(".hero-status"), "frame", "initial");
    push(friendsRoot.querySelector<HTMLElement>(".hero-prompt"), "text", "initial");
    push(friendsRoot.querySelector<HTMLElement>(".hero-title"), "text", "initial");
    push(friendsRoot.querySelector<HTMLElement>(".hero-desc"), "text", "initial");
    push(friendsRoot.querySelector<HTMLElement>(".hero-hud"), "frame", "initial");
    push(friendsRoot.querySelector<HTMLElement>(".mast-art-frame"), "frame", "initial");
    friendsRoot.querySelectorAll<HTMLElement>(".section-head .section-title").forEach((el) => push(el, "text"));
    push(friendsRoot.querySelector<HTMLElement>(".owner-card"), "frame");
    friendsRoot.querySelectorAll<HTMLElement>(".friend-card").forEach((card) => push(card, "frame"));
  }

  // 5) Tools (/tools/ — list & detail views)
  const toolsRoot = findScope(".tools-root");
  if (isElementVisible(toolsRoot)) {
    const detailRoot = toolsRoot.querySelector<HTMLElement>(".detail");
    if (detailRoot) {
      push(detailRoot.querySelector<HTMLElement>(".back"), "frame", "initial");
      push(detailRoot.querySelector<HTMLElement>(".d-hero"), "hero", "initial");
      push(detailRoot.querySelector<HTMLElement>(".d-hero h1"), "text", "initial");
      push(detailRoot.querySelector<HTMLElement>(".d-desc"), "text", "initial");
      push(detailRoot.querySelector<HTMLElement>(".stats"), "frame", "initial");
      push(detailRoot.querySelector<HTMLElement>(".showcase"), "frame");
      detailRoot.querySelectorAll<HTMLElement>(".d-section").forEach((sec) => push(sec, "frame"));
      push(detailRoot.querySelector<HTMLElement>(".pager"), "frame");
    } else {
      push(toolsRoot.querySelector<HTMLElement>(".hero-badge"), "text", "initial");
      push(toolsRoot.querySelector<HTMLElement>(".hero-title"), "text", "initial");
      push(toolsRoot.querySelector<HTMLElement>(".hero-sub"), "text", "initial");
      push(toolsRoot.querySelector<HTMLElement>(".tools-marquee"), "hero", "initial");
      push(toolsRoot.querySelector<HTMLElement>(".tm-cta-wrap"), "frame", "initial");
      toolsRoot.querySelectorAll<HTMLElement>(".grid > .card").forEach((card) => push(card, "frame"));
    }
  }

  // 6) About (/about/)
  const aboutRoot = findScope(".about-page");
  if (isElementVisible(aboutRoot)) {
    push(aboutRoot.querySelector<HTMLElement>(".hero-status"), "frame", "initial");
    push(aboutRoot.querySelector<HTMLElement>(".hero-prompt"), "text", "initial");
    push(aboutRoot.querySelector<HTMLElement>(".hero-name"), "text", "initial");
    push(aboutRoot.querySelector<HTMLElement>(".hero-role"), "text", "initial");
    push(aboutRoot.querySelector<HTMLElement>(".hero-actions"), "frame", "initial");
    push(aboutRoot.querySelector<HTMLElement>(".hero-avatar-frame"), "frame", "initial");
    push(aboutRoot.querySelector<HTMLElement>(".hero-avatar-meta"), "frame", "initial");
    aboutRoot.querySelectorAll<HTMLElement>(".section-head .section-title").forEach((el) => push(el, "text"));
    aboutRoot.querySelectorAll<HTMLElement>(".skill-card, .project-card, .contact-card").forEach((card) => push(card, "frame"));
  }

  // 7) Tech Archive (/moments/tech/)
  const techRoot = findScope(".tech-archive");
  if (isElementVisible(techRoot)) {
    push(techRoot.querySelector<HTMLElement>(".tech-archive__hero"), "hero", "initial");
    push(techRoot.querySelector<HTMLElement>(".tech-archive__eyebrow"), "text", "initial");
    push(techRoot.querySelector<HTMLElement>(".tech-archive__hero h1"), "text", "initial");
    push(techRoot.querySelector<HTMLElement>(".tech-archive__subtitle"), "text", "initial");
    push(techRoot.querySelector<HTMLElement>(".tech-archive__stats"), "frame", "initial");
    push(techRoot.querySelector<HTMLElement>(".tech-archive__section-head"), "text");
    push(techRoot.querySelector<HTMLElement>(".tech-archive__empty"), "frame");
    techRoot.querySelectorAll<HTMLElement>(".tech-archive__card").forEach((card) => {
      push(card, "frame");
    });
  }

  // 8) Life Timeline (/moments/life/)
  const lifeRoot = findScope(".life-timeline");
  if (isElementVisible(lifeRoot)) {
    push(lifeRoot.querySelector<HTMLElement>(".life-timeline__hero"), "hero", "initial");
    push(lifeRoot.querySelector<HTMLElement>(".life-timeline__eyebrow"), "text", "initial");
    push(lifeRoot.querySelector<HTMLElement>(".life-timeline__hero h1"), "text", "initial");
    push(lifeRoot.querySelector<HTMLElement>(".life-timeline__hero p"), "text", "initial");
    push(lifeRoot.querySelector<HTMLElement>(".life-timeline__stats"), "frame", "initial");
    push(lifeRoot.querySelector<HTMLElement>(".life-timeline__toolbar"), "frame");
    push(lifeRoot.querySelector<HTMLElement>(".life-timeline__empty"), "frame");
    lifeRoot.querySelectorAll<HTMLElement>(".life-timeline__card").forEach((card) => {
      push(card, "frame");
    });
  }

  // 9) Article Reader (/moments/tech/[slug]/)
  const readerRoot = findScope(".article-reader");
  if (isElementVisible(readerRoot)) {
    push(readerRoot.querySelector<HTMLElement>(".article-reader__breadcrumb"), "text", "initial");
    push(readerRoot.querySelector<HTMLElement>(".article-reader__hero"), "hero", "initial");
    push(readerRoot.querySelector<HTMLElement>(".article-reader__hero h1"), "text", "initial");
    push(readerRoot.querySelector<HTMLElement>(".article-reader__summary"), "text", "initial");
    push(readerRoot.querySelector<HTMLElement>(".article-reader__toc-inner"), "frame", "initial");
    readerRoot
      .querySelectorAll<HTMLElement>(".article-reader__prose > h2, .article-reader__prose > h3")
      .forEach((heading) => push(heading, "text"));
    readerRoot
      .querySelectorAll<HTMLElement>(
        ".article-reader__prose > .code-block, .article-reader__prose > blockquote, .article-reader__prose img, .article-reader__prose > table",
      )
      .forEach((block) => push(block, "frame"));
  }

  return { initial: initial.slice(0, 8), scrollTargets };
}

export function enhanceBlogSwarm(root: HTMLElement): () => void {
  // Always neutralize built-in [data-reveal] hiding first (even under reduced-motion)
  // so no elements stay invisible, blurred, or offset by 22px during geometry reads.
  neutralizeReveals(root);

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return () => {};
  }

  root.setAttribute("data-swarm-measure", "");
  void root.offsetHeight;
  const { initial, scrollTargets } = collectBlogTargets(root);
  root.removeAttribute("data-swarm-measure");

  if (initial.length === 0 && scrollTargets.length === 0) {
    return () => {};
  }

  const isCompact = window.innerWidth < 640;

  // Shared non-blocking fixed overlay stage
  const stage = document.createElement("div");
  stage.className = "blog-swarm-stage";
  stage.setAttribute("aria-hidden", "true");

  // Figma-style pixel rulers + alignment crosshairs (active during initial sweep on desktop)
  const chrome = document.createElement("div");
  chrome.className = "bs-chrome";

  const guideX = document.createElement("div");
  guideX.className = "bs-guide bs-guide--x";
  const guideY = document.createElement("div");
  guideY.className = "bs-guide bs-guide--y";

  if (!isCompact) {
    const vw = window.innerWidth || 1440;
    const vh = window.innerHeight || 900;
    const rulerX = document.createElement("div");
    rulerX.className = "bs-ruler bs-ruler--x";
    for (let x = 100; x < vw; x += 100) {
      const tick = document.createElement("span");
      tick.style.left = `${x}px`;
      tick.textContent = String(x);
      rulerX.append(tick);
    }
    const rulerY = document.createElement("div");
    rulerY.className = "bs-ruler bs-ruler--y";
    for (let y = 100; y < vh; y += 100) {
      const tick = document.createElement("span");
      tick.style.top = `${y}px`;
      tick.textContent = String(y);
      rulerY.append(tick);
    }
    chrome.append(rulerX, rulerY);
  }
  chrome.append(guideX, guideY);
  stage.append(chrome);
  document.body.append(stage);

  const activeTasks: ActiveTask[] = [];
  const animatedSet = new WeakSet<HTMLElement>();
  let agentCursor = 0;
  let raf = 0;
  let disposed = false;
  let chromeTimer = 0;
  let batchTimer = 0;
  let pendingBatch: Array<{ el: HTMLElement; kind: SketchKind }> = [];

  const restoreElement = (task: ActiveTask) => {
    const { el, saved } = task;
    if (!el.isConnected) return;
    el.style.transition = saved.transition;
    el.style.opacity = saved.opacity;
    el.style.clipPath = saved.clipPath;
  };

  const removeTaskDom = (task: ActiveTask) => {
    task.boxEl.remove();
    task.cursorEl.remove();
  };

  const enqueueBatch = (
    items: Array<{ el: HTMLElement; kind: SketchKind }>,
    isInitial: boolean,
  ) => {
    if (disposed || items.length === 0) return;
    const now = performance.now();
    const vw = window.innerWidth || 1440;
    const vh = window.innerHeight || 900;

    const batchItems = items.slice(0, isInitial ? 8 : 4);
    if (isInitial) {
      chrome.classList.add("is-visible");
      window.clearTimeout(chromeTimer);
      const chromeDuration = Math.max(1450, (batchItems.length - 1) * 95 + 1060);
      chromeTimer = window.setTimeout(() => {
        chrome.classList.remove("is-visible");
      }, chromeDuration);
    }

    batchItems.forEach(({ el, kind }, idx) => {
      if (animatedSet.has(el) || !el.isConnected) return;
      const rect = el.getBoundingClientRect();
      if (rect.width < 16 || rect.height < 12) return;
      animatedSet.add(el);

      const agent = AGENTS[agentCursor++ % AGENTS.length];
      const saved: SavedStyle = {
        opacity: el.style.opacity,
        clipPath: el.style.clipPath,
        transition: el.style.transition,
      };

      // Prepare target for sketching without mutating React DOM children.
      // For "hero" containers, keep container opacity intact so child text carets stay sharp.
      el.style.transition = "none";
      if (kind === "text") {
        el.style.clipPath = "inset(0 100% 0 0)";
        el.style.opacity = "1";
      } else if (kind === "frame") {
        el.style.opacity = "0.06";
      }

      const boxEl = document.createElement("div");
      boxEl.className = `bs-box bs-box--${kind}`;
      boxEl.style.left = `${rect.left}px`;
      boxEl.style.top = `${rect.top}px`;
      boxEl.style.width = kind === "text" ? `${rect.width}px` : "0px";
      boxEl.style.height = kind === "text" ? `${rect.height}px` : "0px";
      boxEl.style.opacity = "0";
      boxEl.innerHTML =
        `<i class="bs-c tl"></i><i class="bs-c tr"></i><i class="bs-c bl"></i><i class="bs-c br"></i>` +
        (kind === "text"
          ? `<span class="bs-caret" aria-hidden="true"></span>`
          : `<span class="bs-wire-icon" aria-hidden="true"></span>`) +
        `<span class="bs-dim">${Math.round(rect.width)} × ${Math.round(rect.height)}</span>`;

      const dimEl = boxEl.querySelector<HTMLSpanElement>(".bs-dim")!;
      const caretEl = boxEl.querySelector<HTMLSpanElement>(".bs-caret");

      const cursorEl = document.createElement("div");
      cursorEl.className = `bs-cursor${isCompact ? " is-compact" : ""}`;
      cursorEl.style.setProperty("--bs-agent", agent.color);
      cursorEl.style.setProperty("--bs-bg", agent.bg);
      cursorEl.innerHTML =
        `<span class="bs-cross" aria-hidden="true">+</span>` +
        `<span class="bs-chip">` +
        `<span class="bs-icon"><img src="${agent.icon}" alt="" width="18" height="18" decoding="async"><b>${agent.mark}</b></span>` +
        (isCompact ? "" : `<em>${agent.name}</em>`) +
        `</span>`;

      // Hide fallback letter once real icon paints
      const img = cursorEl.querySelector<HTMLImageElement>("img");
      if (img) {
        const hideFallback = () => img.parentElement?.classList.add("has-img");
        if (img.complete && img.naturalWidth > 0) hideFallback();
        else img.addEventListener("load", hideFallback, { once: true });
      }

      // Entry and exit trajectories
      const side = (idx + agentCursor) % 4;
      const startX = side === 0 ? -48 : side === 1 ? vw + 48 : Math.min(vw - 40, Math.max(40, rect.left + (idx - 1) * 140));
      const startY = side === 2 ? Math.max(110, rect.top - 120) : side === 3 ? Math.min(vh + 48, rect.bottom + 120) : Math.min(vh - 60, Math.max(120, rect.top));
      const exitX = idx % 2 === 0 ? Math.min(vw + 70, rect.right + 160) : Math.max(-70, rect.left - 160);
      const exitY = Math.max(70, rect.top - 70);

      const stagger = isInitial ? idx * 95 : idx * 70;
      const flyMs = isInitial ? 240 : 190;
      const drawMs = kind === "text" ? (isInitial ? 520 : 420) : isInitial ? 560 : 460;
      const holdMs = isInitial ? 260 : 180;
      const exitMs = 260;

      stage.append(boxEl, cursorEl);
      activeTasks.push({
        el,
        kind,
        agent,
        saved,
        startAt: now + stagger,
        flyMs,
        drawMs,
        holdMs,
        exitMs,
        startX,
        startY,
        exitX,
        exitY,
        boxEl,
        dimEl,
        caretEl,
        cursorEl,
        settled: false,
        done: false,
      });
    });

    if (!raf && activeTasks.length > 0) {
      raf = window.requestAnimationFrame(tick);
    }
  };

  const tick = (now: number) => {
    raf = 0;
    if (disposed) return;

    const vw = window.innerWidth || 1440;
    const vh = window.innerHeight || 900;
    let leadX = -1;
    let leadY = -1;

    for (let i = activeTasks.length - 1; i >= 0; i--) {
      const task = activeTasks[i];
      if (!task.el.isConnected) {
        removeTaskDom(task);
        activeTasks.splice(i, 1);
        continue;
      }

      const rect = task.el.getBoundingClientRect();
      // If user scrolled far past the target, immediately restore and complete cleanly
      if (rect.bottom < -120 || rect.top > vh + 160) {
        restoreElement(task);
        removeTaskDom(task);
        activeTasks.splice(i, 1);
        continue;
      }

      const t = now - task.startAt;
      const tDrawEnd = task.flyMs + task.drawMs;
      const tHoldEnd = tDrawEnd + task.holdMs;
      const tTotal = tHoldEnd + task.exitMs;

      // Always keep box locked to live element coordinates
      const displayH =
        task.kind === "hero" && rect.height > vh * 0.92
          ? Math.max(220, Math.min(rect.height, vh - Math.max(24, rect.top) - 28))
          : rect.height;
      task.boxEl.style.left = `${rect.left.toFixed(1)}px`;
      task.boxEl.style.top = `${rect.top.toFixed(1)}px`;

      let cx = task.startX;
      let cy = task.startY;
      let cAlpha = 1;

      if (t < 0) {
        cAlpha = 0;
        task.boxEl.style.opacity = "0";
      } else if (t < task.flyMs) {
        const k = easeInOutQuad(t / task.flyMs);
        const arc = Math.sin(k * Math.PI) * 28;
        const targetX = rect.left;
        const targetY = task.kind === "text" ? rect.top + rect.height * 0.5 : rect.top;
        cx = task.startX + (targetX - task.startX) * k;
        cy = task.startY + (targetY - task.startY) * k - arc;
        cAlpha = Math.min(1, k * 2.6);
        task.boxEl.style.opacity = task.kind === "text" ? String(k * 0.85) : "0";
        if (task.kind === "text") {
          task.boxEl.style.width = `${rect.width.toFixed(1)}px`;
          task.boxEl.style.height = `${rect.height.toFixed(1)}px`;
        }
      } else if (t < tDrawEnd) {
        const k = easeOutCubic((t - task.flyMs) / task.drawMs);
        task.boxEl.style.opacity = "1";

        if (task.kind === "frame" || task.kind === "hero") {
          const curW = Math.max(10, rect.width * k);
          const curH = Math.max(10, displayH * k);
          task.boxEl.style.width = `${curW.toFixed(1)}px`;
          task.boxEl.style.height = `${curH.toFixed(1)}px`;
          task.dimEl.textContent = `${Math.round(curW)} × ${Math.round(rect.height * k)}`;
          cx = rect.left + curW;
          cy = Math.min(vh - 28, Math.max(24, rect.top + curH));

          // Wireframe holds crisp first, then smoothly dissolves into real visual
          const revealK = k > 0.55 ? (k - 0.55) / 0.45 : 0;
          if (task.kind === "frame") {
            task.el.style.opacity = String(0.06 + revealK * 0.94);
          }
          task.boxEl.style.setProperty("--bs-fill-alpha", String(Math.max(0, 1 - revealK * 1.15)));
        } else {
          // Text outline box + left-to-right typing caret sweep
          task.boxEl.style.width = `${rect.width.toFixed(1)}px`;
          task.boxEl.style.height = `${rect.height.toFixed(1)}px`;
          task.dimEl.textContent = `${Math.round(rect.width)} × ${Math.round(rect.height)}`;
          const pct = k * 100;
          task.el.style.clipPath = `inset(0 ${(100 - pct).toFixed(2)}% 0 0)`;
          if (task.caretEl) {
            task.caretEl.style.opacity = "1";
            task.caretEl.style.left = `${(rect.width * k).toFixed(1)}px`;
          }
          cx = rect.left + rect.width * k;
          cy = rect.top + rect.height * 0.55;
        }

        if (leadX < 0) {
          leadX = rect.left;
          leadY = rect.top;
        }
      } else if (t < tHoldEnd) {
        if (!task.settled) {
          task.settled = true;
          restoreElement(task);
          task.boxEl.classList.add("is-settled");
          if (task.caretEl) task.caretEl.style.opacity = "0";
        }
        task.boxEl.style.width = `${rect.width.toFixed(1)}px`;
        task.boxEl.style.height = `${displayH.toFixed(1)}px`;
        task.dimEl.textContent = `${Math.round(rect.width)} × ${Math.round(rect.height)}`;
        const hk = (t - tDrawEnd) / task.holdMs;
        task.boxEl.style.opacity = String(Math.max(0.18, 1 - hk * 0.78));
        cx = rect.right;
        cy = task.kind === "text" ? rect.top + rect.height * 0.55 : Math.min(vh - 28, rect.top + displayH);
      } else if (t < tTotal) {
        if (!task.settled) {
          task.settled = true;
          restoreElement(task);
        }
        const ek = easeInOutQuad((t - tHoldEnd) / task.exitMs);
        const baseX = rect.right;
        const baseY = task.kind === "text" ? rect.top + rect.height * 0.55 : Math.min(vh - 28, rect.top + displayH);
        cx = baseX + (task.exitX - baseX) * ek;
        cy = baseY + (task.exitY - baseY) * ek;
        cAlpha = Math.max(0, 1 - ek * 1.15);
        task.boxEl.style.opacity = String(Math.max(0, 0.2 * (1 - ek * 1.4)));
      } else {
        restoreElement(task);
        removeTaskDom(task);
        activeTasks.splice(i, 1);
        continue;
      }

      const clampedCx = isCompact ? Math.min(vw - 36, Math.max(8, cx)) : cx;
      const clampedCy = isCompact ? Math.min(vh - 36, Math.max(66, cy)) : cy;
      task.cursorEl.style.opacity = cAlpha.toFixed(3);
      task.cursorEl.style.transform = `translate3d(${clampedCx.toFixed(1)}px, ${clampedCy.toFixed(1)}px, 0)`;
    }

    if (leadX >= 0) {
      guideX.style.transform = `translate3d(0, ${leadY.toFixed(1)}px, 0)`;
      guideY.style.transform = `translate3d(${leadX.toFixed(1)}px, 0, 0)`;
      guideX.style.opacity = "1";
      guideY.style.opacity = "1";
    } else {
      guideX.style.opacity = "0";
      guideY.style.opacity = "0";
    }

    if (activeTasks.length > 0) {
      raf = window.requestAnimationFrame(tick);
    }
  };

  // Start initial above-the-fold sweep on next paint
  const startTimer = window.setTimeout(() => {
    if (!disposed) enqueueBatch(initial, true);
  }, 40);

  // Scroll observer for cards / headings / images entering viewport as user reads
  const kindMap = new WeakMap<Element, SketchKind>();
  const io = new IntersectionObserver(
    (entries) => {
      let added = false;
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target as HTMLElement;
        io.unobserve(el);
        if (animatedSet.has(el)) continue;
        const kind = kindMap.get(el) ?? "frame";
        pendingBatch.push({ el, kind });
        added = true;
      }
      if (added && !batchTimer) {
        batchTimer = window.setTimeout(() => {
          batchTimer = 0;
          const batch = pendingBatch.splice(0, pendingBatch.length);
          enqueueBatch(batch, false);
        }, 55);
      }
    },
    { threshold: 0.08, rootMargin: "0px 0px -30px 0px" },
  );

  scrollTargets.forEach(({ el, kind }) => {
    kindMap.set(el, kind);
    io.observe(el);
  });

  // Escape immediately settles any active sketch cleanly
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Escape") return;
    chrome.classList.remove("is-visible");
    while (activeTasks.length > 0) {
      const task = activeTasks.pop()!;
      restoreElement(task);
      removeTaskDom(task);
    }
  };
  window.addEventListener("keydown", onKeyDown);

  return () => {
    disposed = true;
    window.clearTimeout(startTimer);
    window.clearTimeout(chromeTimer);
    window.clearTimeout(batchTimer);
    if (raf) window.cancelAnimationFrame(raf);
    io.disconnect();
    window.removeEventListener("keydown", onKeyDown);
    while (activeTasks.length > 0) {
      const task = activeTasks.pop()!;
      restoreElement(task);
      removeTaskDom(task);
    }
    stage.remove();
  };
}
