import sourceTools from "./tools-data.json";
import { enhancePageEnter } from "@/lib/page-enter";

type Tool = (typeof sourceTools)[number];
type IconName = Tool["features"][number]["icon"] | Tool["runtime"][number]["icon"] |
  "apple" | "smartphone" | "arrow-left" | "arrow-right" | "download" | "external" |
  "check" | "alert" | "play" | "globe";

const scope = "data-v-2a393b97";
const assetRoot = "/sites/yihanglizi-cn-bc4c2f76/shared/tools-app/assets/";
const tools = [...sourceTools].reverse();

const icons: Partial<Record<IconName, string>> = {
  monitor: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
  terminal: '<path d="M4 17l6-6-6-6M12 19h8"/>',
  plugin: '<path d="M10 3a2 2 0 0 1 4 0v1h2a2 2 0 0 1 2 2v2h1a2 2 0 0 1 0 4h-1v2a2 2 0 0 1-2 2h-2v1a2 2 0 0 1-4 0v-1H8a2 2 0 0 1-2-2v-2H5a2 2 0 0 1 0-4h1V6a2 2 0 0 1 2-2h2z"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  apple: '<path d="M12 20c-4 0-6-2-6-5 0-2 1-4 3-4 1 0 2 1 3 1s2-1 3-1c2 0 3 2 3 4 0 3-2 5-6 5z"/><path d="M12 20v1"/>',
  smartphone: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.5 7.2L4 21l1.8-5.5A8 8 0 1 1 21 12z"/>',
  sparkles: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  files: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
  bot: '<rect x="4" y="8" width="16" height="11" rx="2"/><path d="M12 8V5M9 3h6"/><circle cx="9" cy="13" r="1"/><circle cx="15" cy="13" r="1"/><path d="M2 12h2M20 12h2"/>',
  "layout-dashboard": '<rect x="3" y="3" width="8" height="9" rx="1"/><rect x="3" y="15" width="8" height="6" rx="1"/><rect x="14" y="3" width="7" height="6" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
  users: '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3 3-5 6-5s6 2 6 5"/><path d="M16 5a3 3 0 0 1 0 6M21 20c0-2-1-4-3-4.5"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-2.7 1.1V21a2 2 0 0 1-4 0v-.1A1.6 1.6 0 0 0 7 19.4a1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.6 1.6 0 0 0 3.6 14H3a2 2 0 0 1 0-4h.1A1.6 1.6 0 0 0 4.6 7a1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.6 1.6 0 0 0 9 3.6V3a2 2 0 0 1 4 0v.1A1.6 1.6 0 0 0 15 4.6a1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.6 1.6 0 0 0 19.4 9h.1a2 2 0 0 1 0 4h-.1z"/>',
  cpu: '<rect x="5" y="5" width="14" height="14" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3"/>',
  shield: '<path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  workflow: '<rect x="3" y="3" width="6" height="6" rx="1"/><circle cx="18" cy="6" r="2"/><path d="M9 6h7M6 9v6a3 3 0 0 0 3 3h6"/>',
  "file-check": '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h7"/><path d="M14 3v5h5"/><path d="M16 14l2 2 4-4"/>',
  layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
  code: '<path d="M8 8l-4 4 4 4M16 8l4 4-4 4M14 4l-4 16"/>',
  brain: '<path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 6 0V4z"/><path d="M15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-6 0"/>',
  languages: '<path d="M5 8h6M8 5v3M5 8c0 4 2 7 7 8M11 12c0 4-1 8-6 10M13 19l4-9 4 9M14 16h6"/>',
  "git-branch": '<circle cx="6" cy="6" r="2"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="9" r="2"/><path d="M6 8v8M6 12a6 6 0 0 0 6-6h4"/>',
  wrench: '<path d="M14.7 6.3a4 4 0 0 0-5-5l2.2 2.2-2.8 2.8-2.2-2.2a4 4 0 0 0 5 5L20 17.2 17.2 20z"/>',
  "arrow-left": '<path d="M19 12H5M12 19l-7-7 7-7"/>',
  "arrow-right": '<path d="M5 12h14M12 5l7 7-7 7"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/>',
  check: '<path d="M20 6L9 17l-5-5"/>',
  alert: '<path d="M12 3l9 16H3z"/><path d="M12 10v4M12 17h.01"/>',
  play: '<circle cx="12" cy="12" r="9"/><path d="M10 8.5l5 3.5-5 3.5z"/>',
};

function esc(value: unknown): string {
  return String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
}

function svg(name: IconName): string {
  return `<svg viewBox="0 0 24 24" class="ic" ${scope}>${icons[name] ?? icons.sparkles}</svg>`;
}

function logo(tool: Tool, large = false): string {
  return `<div class="logo${large ? " lg" : ""}" ${scope}><img src="${assetRoot}${esc(tool.icon)}" alt="${esc(tool.name)}" loading="lazy" ${scope}></div>`;
}

function marqueePill(tool: Tool, index: number, duplicate = false): string {
  const aria = duplicate ? ` aria-hidden="true" tabindex="-1"` : "";
  return `<button type="button" class="tm-pill" data-tool-index="${index}" style="--accent:${tool.accent};--accent-soft:${tool.accentSoft};"${aria} ${scope}><span class="tm-pill-icon" ${scope}><img src="${assetRoot}${esc(tool.icon)}" alt="${duplicate ? "" : esc(tool.name)}" width="28" height="28" loading="lazy" ${scope}></span><span class="tm-pill-name" ${scope}>${esc(tool.name)}</span></button>`;
}

function renderMarquee(): string {
  const mid = Math.ceil(tools.length / 2);
  const rowA = tools.slice(0, mid).map((tool, i) => ({ tool, index: i }));
  const rowB = tools.slice(mid).map((tool, i) => ({ tool, index: mid + i }));
  const trackA = rowA.map(({ tool, index }) => marqueePill(tool, index, false)).join("")
    + rowA.map(({ tool, index }) => marqueePill(tool, index, true)).join("");
  const trackB = rowB.map(({ tool, index }) => marqueePill(tool, index, false)).join("")
    + rowB.map(({ tool, index }) => marqueePill(tool, index, true)).join("");
  return `<div class="tools-marquee" aria-label="国产 AI 编程工具精选展示" ${scope}>
    <div class="tm-row" ${scope}><div class="tm-track tm-track--fwd" ${scope}>${trackA}</div></div>
    <div class="tm-row" ${scope}><div class="tm-track tm-track--rev" ${scope}>${trackB}</div></div>
  </div>`;
}

function mountToolsGalaxy(stage: HTMLElement, canvas: HTMLCanvasElement): () => void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const count = window.innerWidth < 700 ? 780 : 1550;

  type StarParticle = {
    x: number;
    y: number;
    z: number;
    size: number;
    colorIdx: number;
    phase: number;
    alpha: number;
  };

  // Precompute spherical starburst cluster with bright dense core & swirling stardust halo
  const particles: StarParticle[] = [];
  for (let i = 0; i < count; i++) {
    const u = Math.random();
    const v = Math.random();
    const theta = u * Math.PI * 2;
    const phi = Math.acos(2 * v - 1);
    // Concentrate particles toward the luminous center, tapering smoothly outward
    const radius = Math.pow(Math.random(), 0.72);
    const x = radius * Math.sin(phi) * Math.cos(theta);
    const y = radius * Math.cos(phi) * 0.94;
    const z = radius * Math.sin(phi) * Math.sin(theta);
    const nearCore = 1 - radius;
    particles.push({
      x,
      y,
      z,
      size: 0.75 + Math.random() * 1.55 + nearCore * 0.55,
      colorIdx: i % 5,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.32 + Math.random() * 0.58 + nearCore * 0.15,
    });
  }

  const readPalette = () => {
    const cyber = document.documentElement.dataset.docTheme === "cyber";
    return cyber
      ? {
          dots: ["#fff6e3", "#ffbe3b", "#ff7f36", "#ffd98c", "#ff9d66"],
          core0: "rgba(255, 246, 224, 0.55)",
          core1: "rgba(255, 174, 42, 0.22)",
          core2: "rgba(255, 107, 38, 0.06)",
        }
      : {
          dots: ["#ffffff", "#d4b6ff", "#f596ca", "#78e2ff", "#ffe2a6"],
          core0: "rgba(255, 248, 255, 0.62)",
          core1: "rgba(189, 146, 255, 0.24)",
          core2: "rgba(104, 176, 255, 0.07)",
        };
  };

  let palette = readPalette();
  let width = 1;
  let height = 1;
  let dpr = 1;
  let visible = true;
  let raf = 0;
  let lastFrame = 0;
  let angle = 0;

  const drawFrame = (now: number) => {
    const dt = lastFrame ? Math.min((now - lastFrame) / 1000, 0.06) : 1 / 30;
    lastFrame = now;
    if (!reduceMotion) angle += dt * 0.11;

    ctx.clearRect(0, 0, width, height);

    const cx = width * 0.5;
    const cy = height * 0.54;
    const scale = Math.min(width * 0.34, height * 0.52);

    // Central luminous supernova bloom
    const glowR = scale * 0.92;
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, glowR);
    grad.addColorStop(0, palette.core0);
    grad.addColorStop(0.22, palette.core1);
    grad.addColorStop(0.58, palette.core2);
    grad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
    ctx.fill();

    // Rotate and project 3D stardust particles
    const cosY = Math.cos(angle);
    const sinY = Math.sin(angle);
    const tilt = 0.22;
    const cosX = Math.cos(tilt);
    const sinX = Math.sin(tilt);
    const t = now * 0.0018;

    for (let i = 0; i < count; i++) {
      const p = particles[i];
      const rx = p.x * cosY - p.z * sinY;
      const rz0 = p.x * sinY + p.z * cosY;
      const ry = p.y * cosX - rz0 * sinX;
      const rz = p.y * sinX + rz0 * cosX;

      const depth = 2.4 / (2.4 - rz * 0.85);
      const sx = cx + rx * scale * depth;
      const sy = cy + ry * scale * depth;
      if (sx < -4 || sx > width + 4 || sy < -4 || sy > height + 4) continue;

      const twinkle = reduceMotion ? 1 : 0.72 + 0.28 * Math.sin(t + p.phase);
      const alpha = Math.min(1, p.alpha * twinkle * (0.55 + depth * 0.35));
      const r = Math.max(0.6, p.size * depth * 0.72);

      ctx.globalAlpha = alpha;
      ctx.fillStyle = palette.dots[p.colorIdx];
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  const resize = () => {
    const rect = stage.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return;
    width = rect.width;
    height = rect.height;
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawFrame(performance.now());
  };

  const tick = (now: number) => {
    raf = window.requestAnimationFrame(tick);
    if (document.hidden || !visible || now - lastFrame < 1000 / 30) return;
    drawFrame(now);
  };

  const onTheme = () => {
    palette = readPalette();
    drawFrame(performance.now());
  };

  const ro = new ResizeObserver(resize);
  ro.observe(stage);
  const io = new IntersectionObserver(
    (entries) => {
      visible = entries[0]?.isIntersecting ?? true;
    },
    { rootMargin: "120px 0px" },
  );
  io.observe(stage);
  window.addEventListener("clone:theme-change", onTheme);

  resize();
  if (!reduceMotion) {
    raf = window.requestAnimationFrame(tick);
  }

  return () => {
    window.cancelAnimationFrame(raf);
    ro.disconnect();
    io.disconnect();
    window.removeEventListener("clone:theme-change", onTheme);
  };
}

function renderList(): string {
  return `<section ${scope}>
    <header class="hero tools-showcase" data-enter-hero ${scope}>
      <canvas class="tm-galaxy" aria-hidden="true" ${scope}></canvas>
      <div class="page-aurora" aria-hidden="true" ${scope}><i ${scope}></i><i ${scope}></i><i ${scope}></i></div>
      <div class="hero-badge" data-reveal ${scope}>国产 AI 编程工具 · ${tools.length} 款精选</div>
      <h1 class="hero-title" data-reveal ${scope}>国产 AI 编程 Agent 薅羊毛指南</h1>
      <p class="hero-sub" data-reveal ${scope}>一站式盘点当下最热门的国产 AI 编程助手，逐个对比能力边界、运行形态与下载方式，帮你找到最顺手的那一个。</p>
      ${renderMarquee()}
      <div class="tm-cta-wrap" data-reveal ${scope}>
        <button type="button" class="tm-explore-btn" data-tools-scroll-grid ${scope}>浏览全部 ${tools.length} 款工具 <span aria-hidden="true">→</span></button>
      </div>
    </header>
    <div class="grid" id="tools-grid" ${scope}>${tools.map((tool, index) => `<article class="card" data-reveal tabindex="0" role="button" data-tool-index="${index}" style="--accent:${tool.accent};--accent-soft:${tool.accentSoft};" ${scope}>
      <div class="card-glow" ${scope}></div><div class="card-head" ${scope}>${logo(tool)}<div class="card-titles" ${scope}><h3 ${scope}>${esc(tool.name)}</h3><p ${scope}>${esc(tool.company)}</p></div></div>
      <p class="card-desc" ${scope}>${esc(tool.description)}</p><div class="card-foot" ${scope}>${tool.badges.map(badge => `<span class="tag" ${scope}>${esc(badge)}</span>`).join("")}<span class="more" ${scope}>查看详情 →</span></div>
    </article>`).join("")}</div>
  </section>`;
}

function platformIcon(os: string): IconName {
  if (os === "Windows") return "monitor";
  if (os === "macOS") return "apple";
  if (os === "Linux") return "terminal";
  if (os === "Web") return "globe";
  return "smartphone";
}

function renderDetail(tool: Tool, index: number): string {
  return `<section class="detail" ${scope}>
    <button class="back" type="button" data-tools-back data-reveal ${scope}>${svg("arrow-left")}<span ${scope}>返回工具列表</span></button>
    <header class="d-hero" data-enter-hero style="--accent:${tool.accent};--accent-soft:${tool.accentSoft};" ${scope}>
      <div class="d-head" data-reveal ${scope}>${logo(tool, true)}<div ${scope}><div class="d-tags" ${scope}>${tool.badges.map(badge => `<span class="tag" ${scope}>${esc(badge)}</span>`).join("")}</div><h1 ${scope}>${esc(tool.name)}</h1><p class="d-company" ${scope}><span class="co-label" ${scope}>厂商</span>${esc(tool.company)}</p></div></div>
      <p class="d-desc" data-reveal ${scope}>${esc(tool.description)}</p>
      <div class="stats" data-reveal ${scope}>${tool.quickStats.map(stat => `<div class="stat" ${scope}><b ${scope}>${esc(stat.value)}</b><span ${scope}>${esc(stat.label)}</span></div>`).join("")}</div>
      <div class="showcase" data-reveal ${scope}><img src="${assetRoot}${esc(tool.showcase)}" alt="${esc(tool.name)} 界面预览" ${scope}></div>
    </header>
    <div class="d-section" data-reveal ${scope}><h2 ${scope}>${svg("download")} 获取方式</h2><div class="dl-card" ${scope}><div class="dl-urls" ${scope}><span class="dl-label" ${scope}>官方地址</span>${tool.downloadUrls.map(url => `<a href="https://${esc(url.replace(/^https?:\/\//, ""))}" target="_blank" rel="noopener noreferrer" class="url-chip" ${scope}>${svg("external")}${esc(url)}</a>`).join("")}</div><a class="cta" href="${esc(tool.ctaUrl)}" target="_blank" rel="noopener noreferrer" ${scope}>${svg("download")} ${esc(tool.ctaText)}</a></div><div class="platforms" ${scope}><span class="dl-label" ${scope}>支持平台</span>${tool.platforms.map(platform => `<span class="plat" ${scope}>${svg(platformIcon(platform.os))}${esc(platform.label)}</span>`).join("")}</div></div>
    <div class="d-section" data-reveal ${scope}><h2 ${scope}>${svg("cpu")} 运行形态</h2><div class="runtime" ${scope}>${tool.runtime.map(item => `<div class="rt ${item.level}" ${scope}><div class="rt-ic" ${scope}>${svg(item.icon)}</div><div class="rt-body" ${scope}><div class="rt-top" ${scope}><h4 ${scope}>${esc(item.title)}</h4><span class="rt-level ${item.level}" ${scope}>${svg(item.level === "full" ? "check" : "alert")} ${item.level === "full" ? "完整支持" : "部分支持"}</span></div><p class="rt-sub" ${scope}>${esc(item.subtitle)}</p><p class="rt-desc" ${scope}>${esc(item.desc)}</p></div></div>`).join("")}</div></div>
    <div class="d-section" data-reveal ${scope}><h2 ${scope}>${svg("sparkles")} 核心能力</h2><div class="features" ${scope}>${tool.features.map(feature => `<div class="feat" ${scope}><div class="feat-ic" ${scope}>${svg(feature.icon)}</div><h4 ${scope}>${esc(feature.title)}</h4><p ${scope}>${esc(feature.desc)}</p></div>`).join("")}</div></div>
    <nav class="pager" aria-label="工具详情翻页" data-reveal ${scope}><button type="button" data-tools-page="${(index - 1 + tools.length) % tools.length}" ${scope}>${svg("arrow-left")}<span ${scope}>上一个</span></button><button type="button" data-tools-page="${(index + 1) % tools.length}" ${scope}><span ${scope}>下一个</span>${svg("arrow-right")}</button></nav>
  </section>`;
}

export function enhanceTools(root: HTMLElement): () => void {
  const host = root.querySelector<HTMLElement>(".tools-root");
  if (!host) return () => {};
  let selected = -1;
  const preloaded = new Set<string>();
  const preload = (index: number) => {
    const tool = tools[index];
    if (!tool) return;
    const src = `${assetRoot}${tool.showcase}`;
    if (preloaded.has(src)) return;
    preloaded.add(src);
    const image = new Image();
    image.decoding = "async";
    image.src = src;
  };

  let disposeReveal: () => void = () => {};
  let disposeGalaxy: () => void = () => {};
  const reveal = () => { disposeReveal(); disposeReveal = enhancePageEnter(host); };
  const showList = () => {
    selected = -1;
    disposeGalaxy();
    host.innerHTML = renderList();
    const stage = host.querySelector<HTMLElement>(".tools-showcase");
    const canvas = stage?.querySelector<HTMLCanvasElement>(".tm-galaxy");
    disposeGalaxy = stage && canvas ? mountToolsGalaxy(stage, canvas) : () => {};
    reveal();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const showDetail = (index: number) => {
    selected = (index + tools.length) % tools.length;
    disposeGalaxy();
    disposeGalaxy = () => {};
    host.innerHTML = renderDetail(tools[selected], selected);
    reveal();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const onClick = (event: Event) => {
    const target = event.target as Element;
    if (target.closest("[data-tools-scroll-grid]")) {
      host.querySelector<HTMLElement>("#tools-grid")?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    const card = target.closest<HTMLElement>("[data-tool-index]");
    if (card) return showDetail(Number(card.dataset.toolIndex));
    if (target.closest("[data-tools-back]")) return showList();
    const pager = target.closest<HTMLElement>("[data-tools-page]");
    if (pager) showDetail(Number(pager.dataset.toolsPage));
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const card = (event.target as Element).closest<HTMLElement>("[data-tool-index]");
    if (card && card.tagName !== "BUTTON" && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      showDetail(Number(card.dataset.toolIndex));
    } else if (selected >= 0 && event.key === "Escape") showList();
  };
  const onIntent = (event: Event) => {
    const card = (event.target as Element).closest<HTMLElement>("[data-tool-index]");
    if (card) preload(Number(card.dataset.toolIndex));
  };

  host.addEventListener("click", onClick);
  host.addEventListener("keydown", onKeyDown);
  host.addEventListener("pointerover", onIntent);
  host.addEventListener("focusin", onIntent);
  showList();
  return () => {
    disposeGalaxy();
    disposeReveal();
    host.removeEventListener("click", onClick);
    host.removeEventListener("keydown", onKeyDown);
    host.removeEventListener("pointerover", onIntent);
    host.removeEventListener("focusin", onIntent);
  };
}
