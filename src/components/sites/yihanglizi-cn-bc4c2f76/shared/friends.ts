function friendUrl(card: HTMLElement): string | null {
  const raw = card.querySelector<HTMLElement>(".friend-url-text")?.textContent?.trim();
  if (!raw) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    return ["http:", "https:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function playPortalSound(): () => void {
  if (document.documentElement.dataset.soundEffects === "off") return () => {};
  const master = Number(document.documentElement.dataset.soundVolume ?? "1");
  const vol = Number.isFinite(master) ? Math.min(1, Math.max(0, master)) : 1;
  if (vol <= 0.01) return () => {};

  let ctx: AudioContext | null = null;
  try {
    ctx = new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    const now = ctx.currentTime;

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.linearRampToValueAtTime(0.09 * vol, now + 0.14);
    masterGain.gain.exponentialRampToValueAtTime(0.12 * vol, now + 1.15);
    masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.62);
    masterGain.connect(ctx.destination);

    // Warm rising celestial chord (D4 -> A4 -> E5 -> A5 shimmer)
    const tones: Array<[OscillatorType, number, number, number]> = [
      ["sine", 293.66, 329.63, 0.36],
      ["triangle", 440.0, 587.33, 0.24],
      ["sine", 659.25, 880.0, 0.18],
    ];
    for (const [type, fStart, fEnd, weight] of tones) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(fStart, now);
      osc.frequency.exponentialRampToValueAtTime(fEnd, now + 1.25);
      g.gain.setValueAtTime(weight, now);
      osc.connect(g).connect(masterGain);
      osc.start(now);
      osc.stop(now + 1.66);
    }

    // Crisp crystalline bell at portal peak
    const bell = ctx.createOscillator();
    const bellGain = ctx.createGain();
    bell.type = "sine";
    bell.frequency.setValueAtTime(1174.66, now + 1.12);
    bellGain.gain.setValueAtTime(0.0001, now + 1.12);
    bellGain.gain.linearRampToValueAtTime(0.065 * vol, now + 1.16);
    bellGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.62);
    bell.connect(bellGain).connect(ctx.destination);
    bell.start(now + 1.12);
    bell.stop(now + 1.66);
  } catch {
    return () => {};
  }

  return () => {
    if (ctx) {
      void ctx.close().catch(() => {});
      ctx = null;
    }
  };
}

export function enhanceFriends(root: HTMLElement): () => void {
  const foundPage = root.querySelector<HTMLElement>(".friends-page");
  if (!foundPage) return () => {};
  const page: HTMLElement = foundPage;

  const buttons = Array.from(page.querySelectorAll<HTMLButtonElement>(".view-btn"));
  const grid = page.querySelector<HTMLElement>(".friends-grid");
  const mapWrap = page.querySelector<HTMLElement>(".starmap-wrap");
  const map = page.querySelector<HTMLElement>(".starmap");
  const canvas = page.querySelector<HTMLCanvasElement>(".starmap-canvas");
  const thumb = page.querySelector<HTMLElement>(".view-switch-thumb");
  const cards = Array.from(page.querySelectorAll<HTMLButtonElement>(".friend-card"));
  const nodes = Array.from(page.querySelectorAll<HTMLElement>(".sm-node-friend"));
  const resetButton = page.querySelector<HTMLButtonElement>(".sm-mini-btn");
  const cleanups: Array<() => void> = [];
  const manualPositions = new Map<HTMLElement, { x: number; y: number }>();
  const suppressedClicks = new WeakSet<HTMLElement>();
  let hoveredIndex = -1;
  let starView = false;
  let warping = false;
  let stopWarp: (() => void) | null = null;
  let frame = 0;

  function startWarp(card: HTMLElement, url: string, sourceEl?: HTMLElement) {
    if (warping) return;
    warping = true;
    page.classList.add("is-warping");

    const name = card.querySelector<HTMLElement>(".friend-name-text")?.textContent?.trim() || "星海友站";
    const desc = card.querySelector<HTMLElement>(".friend-desc")?.textContent?.trim() || "";
    const hostText = (() => {
      try { return new URL(url).host; } catch { return url; }
    })();
    const avatarSrc =
      sourceEl?.querySelector<HTMLImageElement>("img")?.getAttribute("src") ||
      card.querySelector<HTMLImageElement>(".friend-avatar")?.getAttribute("src") ||
      "";

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isCyber = document.documentElement.dataset.docTheme === "cyber";
    const vw = window.innerWidth || 1440;
    const vh = window.innerHeight || 900;

    // Anchor shockwave & avatar flight directly to the clicked avatar coordinates
    const originTarget =
      sourceEl?.querySelector<HTMLElement>(".sm-node-avatar, .friend-avatar") || sourceEl || card;
    const originRect = originTarget.getBoundingClientRect();
    const hasOrigin = originRect.width > 8 && originRect.height > 8;
    const originX = hasOrigin ? originRect.left + originRect.width * 0.5 : vw * 0.5;
    const originY = hasOrigin ? originRect.top + originRect.height * 0.5 : vh * 0.5;
    const startDx = Math.max(-vw * 0.42, Math.min(vw * 0.42, originX - vw * 0.5));
    const startDy = Math.max(-vh * 0.42, Math.min(vh * 0.42, originY - vh * 0.46));

    const ringRadius = 64;
    const ringCircumference = Number((2 * Math.PI * ringRadius).toFixed(2));

    const overlay = document.createElement("div");
    overlay.className = "sg-warp";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", `正在前往 ${name}`);
    overlay.innerHTML = `
      <canvas class="sg-canvas" aria-hidden="true"></canvas>
      <div class="sg-bloom" aria-hidden="true"></div>
      <div class="sg-stage">
        <div class="sg-badge"><span class="sg-badge-star" aria-hidden="true">✦</span><span>星门跃迁</span></div>
        <div class="sg-portal" style="--sx:${startDx.toFixed(1)}px;--sy:${startDy.toFixed(1)}px;">
          <svg class="sg-astrolabe" viewBox="0 0 180 180" aria-hidden="true">
            <defs>
              <linearGradient id="sg-arc-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="var(--sg-a)"/>
                <stop offset="55%" stop-color="#ffffff"/>
                <stop offset="100%" stop-color="var(--sg-b)"/>
              </linearGradient>
            </defs>
            <circle cx="90" cy="90" r="82" class="sg-ring sg-ring--outer"/>
            <circle cx="90" cy="90" r="73" class="sg-ring sg-ring--ticks"/>
            <circle cx="90" cy="90" r="${ringRadius}" class="sg-ring-track"/>
            <circle cx="90" cy="90" r="${ringRadius}" class="sg-ring-progress"
              stroke="url(#sg-arc-grad)"
              stroke-dasharray="${ringCircumference}"
              stroke-dashoffset="${ringCircumference}"
              data-sg-ring/>
          </svg>
          <div class="sg-avatar-halo" aria-hidden="true"></div>
          <div class="sg-avatar-shell">
            ${avatarSrc ? `<img class="sg-avatar" src="${avatarSrc}" alt="">` : `<span class="sg-avatar-fallback">${name.slice(0, 1)}</span>`}
          </div>
        </div>
        <div class="sg-copy">
          <div class="sg-name" data-sg-name></div>
          ${desc ? `<p class="sg-desc" data-sg-desc></p>` : ""}
          <div class="sg-meta">
            <span class="sg-host" data-sg-host></span>
            <span class="sg-dot" aria-hidden="true">·</span>
            <span class="sg-phase" data-sg-phase>校准星轨</span>
          </div>
        </div>
        <div class="sg-actions">
          <button type="button" class="sg-btn sg-btn--go" data-sg-go>立即直达 ↗</button>
          <button type="button" class="sg-btn sg-btn--cancel" data-sg-cancel>取消 · Esc</button>
        </div>
      </div>
    `;

    overlay.querySelector<HTMLElement>("[data-sg-name]")!.textContent = name;
    const descEl = overlay.querySelector<HTMLElement>("[data-sg-desc]");
    if (descEl) descEl.textContent = desc;
    overlay.querySelector<HTMLElement>("[data-sg-host]")!.textContent = hostText;

    const phaseEl = overlay.querySelector<HTMLElement>("[data-sg-phase]")!;
    const progressRing = overlay.querySelector<SVGCircleElement>("[data-sg-ring]")!;
    const warpCanvas = overlay.querySelector<HTMLCanvasElement>(".sg-canvas")!;
    const bloomEl = overlay.querySelector<HTMLElement>(".sg-bloom")!;
    const ctx = warpCanvas.getContext("2d");

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.body.appendChild(overlay);

    const stopAudio = reduceMotion ? () => {} : playPortalSound();

    const navigateNow = () => {
      const opened = window.open(url, "_blank", "noopener,noreferrer");
      stopWarp?.();
      if (!opened) window.location.assign(url);
    };

    const goBtn = overlay.querySelector<HTMLButtonElement>("[data-sg-go]");
    const cancelBtn = overlay.querySelector<HTMLButtonElement>("[data-sg-cancel]");
    const onBackdropClick = (event: MouseEvent) => {
      if (event.target === overlay || event.target === warpCanvas) stopWarp?.();
    };
    goBtn?.addEventListener("click", navigateNow);
    cancelBtn?.addEventListener("click", () => stopWarp?.());
    overlay.addEventListener("click", onBackdropClick);

    const abort = (event: KeyboardEvent) => {
      if (event.key === "Escape") stopWarp?.();
    };
    window.addEventListener("keydown", abort);

    let warpFrame = 0;
    let finishTimer = 0;

    stopWarp = () => {
      cancelAnimationFrame(warpFrame);
      window.clearTimeout(finishTimer);
      window.removeEventListener("keydown", abort);
      overlay.removeEventListener("click", onBackdropClick);
      stopAudio();
      overlay.remove();
      document.body.style.overflow = previousOverflow;
      page.classList.remove("is-warping");
      warping = false;
      stopWarp = null;
    };

    if (reduceMotion) {
      progressRing.style.strokeDashoffset = "0";
      phaseEl.textContent = "即将抵达";
      finishTimer = window.setTimeout(navigateNow, 260);
      return;
    }

    // 3D Starfield + Wormhole Tunnel Rings
    const palette = isCyber
      ? {
          stars: ["#fff8e8", "#ffd670", "#ffae1a", "#ff7f36", "#ffe9b8"],
          nebulaA: "rgba(255, 174, 26, ",
          nebulaB: "rgba(255, 107, 38, ",
          ring: "rgba(255, 198, 92, ",
          prismA: "rgba(255, 174, 26, ",
          prismB: "rgba(255, 244, 214, ",
          flare: "rgba(255, 214, 128, ",
        }
      : {
          stars: ["#ffffff", "#8ee8ff", "#69d5ff", "#c4b5fd", "#e0f2fe"],
          nebulaA: "rgba(105, 213, 255, ",
          nebulaB: "rgba(167, 139, 250, ",
          ring: "rgba(138, 224, 255, ",
          prismA: "rgba(72, 219, 255, ",
          prismB: "rgba(183, 140, 255, ",
          flare: "rgba(196, 238, 255, ",
        };

    const starCount = vw < 700 ? 240 : 420;
    type Star3D = {
      x: number;
      y: number;
      z: number;
      color: string;
      size: number;
    };
    const spawnStar = (randomZ: boolean): Star3D => {
      const angle = Math.random() * Math.PI * 2;
      // Keep a clean visual sanctuary right behind the avatar while filling the frame
      const dist = 0.08 + Math.pow(Math.random(), 0.72) * 1.42;
      const z = randomZ ? 0.14 + Math.random() * 1.46 : 1.32 + Math.random() * 0.38;
      return {
        x: Math.cos(angle) * dist,
        y: Math.sin(angle) * dist,
        z,
        color: palette.stars[Math.floor(Math.random() * palette.stars.length)],
        size: 0.75 + Math.random() * 1.65,
      };
    };
    const stars: Star3D[] = Array.from({ length: starCount }, () => spawnStar(true));

    // Orbiting energy motes swirling around the stargate aperture
    const motes = Array.from({ length: 48 }, (_, i) => ({
      angle: (i / 48) * Math.PI * 2 + Math.random() * 0.2,
      radius: 82 + Math.random() * 115,
      speed: (0.9 + Math.random() * 1.4) * (i % 2 === 0 ? 1 : -1),
      size: 1.1 + Math.random() * 1.9,
      color: palette.stars[i % palette.stars.length],
    }));

    // 16 volumetric wormhole rings rushing toward camera
    const tunnelRings = Array.from({ length: 16 }, (_, i) => ({
      z: 0.12 + (i / 16) * 1.5,
      rot: i * 0.42,
      spin: (i % 2 === 0 ? 1 : -1) * (0.3 + (i % 4) * 0.12),
    }));

    let started = -1;
    let lastNow = -1;
    const duration = 1480;
    let climaxTriggered = false;

    const render = (now: number) => {
      if (started < 0) {
        started = now;
        lastNow = now;
      }
      const dt = Math.min(0.05, Math.max(0.008, (now - lastNow) / 1000));
      lastNow = now;

      const raw = Math.max(0, Math.min(1, (now - started) / duration));
      // Smooth anticipation -> exhilarating acceleration -> seamless arrival
      const progress = raw < 0.24
        ? 0.15 * (raw / 0.24) * (raw / 0.24)
        : 0.15 + 0.85 * (1 - Math.pow(1 - (raw - 0.24) / 0.76, 2.35));

      // Thrust curve drives star stretch & tunnel speed
      const thrust = 0.55 + Math.pow(raw, 2.05) * 5.6;

      // Update SVG progress ring & phase text
      progressRing.style.strokeDashoffset = (ringCircumference * (1 - progress)).toFixed(2);
      if (raw < 0.3) phaseEl.textContent = "校准星轨";
      else if (raw < 0.78) phaseEl.textContent = "穿越星海";
      else phaseEl.textContent = "即将抵达";

      // Soft pearlescent lens bloom on final climax
      const climax = raw > 0.78 ? (raw - 0.78) / 0.22 : 0;
      if (climax > 0) {
        bloomEl.style.opacity = String(Math.min(1, climax * climax * 0.88));
      }

      if (ctx) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const width = window.innerWidth;
        const height = window.innerHeight;
        const pw = Math.round(width * dpr);
        const ph = Math.round(height * dpr);
        if (warpCanvas.width !== pw || warpCanvas.height !== ph) {
          warpCanvas.width = pw;
          warpCanvas.height = ph;
          warpCanvas.style.width = `${width}px`;
          warpCanvas.style.height = `${height}px`;
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, width, height);

        const cx = width * 0.5;
        const cy = height * 0.44;
        const fov = Math.min(width, height) * 0.64;
        const maxR = Math.hypot(width, height) * 0.64;

        ctx.save();
        ctx.globalCompositeOperation = "lighter";

        // 1) Twin rotating cosmic nebula aurora behind the stargate
        const swirl = now * 0.00075 + raw * 1.8;
        const nebR = Math.min(width, height) * (0.36 + raw * 0.26);
        const nebAlpha = 0.22 + raw * 0.28;

        const gA = ctx.createRadialGradient(
          cx + Math.cos(swirl) * 42,
          cy + Math.sin(swirl) * 28,
          0,
          cx,
          cy,
          nebR,
        );
        gA.addColorStop(0, `${palette.nebulaA}${(nebAlpha * 1.2).toFixed(3)})`);
        gA.addColorStop(0.45, `${palette.nebulaB}${(nebAlpha * 0.62).toFixed(3)})`);
        gA.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = gA;
        ctx.beginPath();
        ctx.arc(cx, cy, nebR, 0, Math.PI * 2);
        ctx.fill();

        const gB = ctx.createRadialGradient(
          cx - Math.cos(swirl * 1.2) * 52,
          cy - Math.sin(swirl * 1.2) * 34,
          0,
          cx,
          cy,
          nebR * 0.85,
        );
        gB.addColorStop(0, `${palette.nebulaB}${(nebAlpha * 0.85).toFixed(3)})`);
        gB.addColorStop(0.5, `${palette.nebulaA}${(nebAlpha * 0.35).toFixed(3)})`);
        gB.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = gB;
        ctx.beginPath();
        ctx.arc(cx, cy, nebR * 0.85, 0, Math.PI * 2);
        ctx.fill();

        // 2) Click-origin shockwave ripples (first 52% of jump)
        if (raw < 0.56) {
          for (let rIdx = 0; rIdx < 3; rIdx++) {
            const localT = (raw - rIdx * 0.07) / 0.38;
            if (localT <= 0 || localT >= 1) continue;
            const easedR = 1 - Math.pow(1 - localT, 3);
            const rad = 26 + easedR * Math.min(width, height) * 0.44;
            const alpha = (1 - localT) * (1 - localT) * 0.62;
            ctx.beginPath();
            ctx.arc(originX, originY, rad, 0, Math.PI * 2);
            ctx.strokeStyle = `${palette.ring}${alpha.toFixed(3)})`;
            ctx.lineWidth = 2.6 * (1 - localT * 0.55);
            ctx.stroke();
          }
        }

        // 3) Swirling luminous starlight motes orbiting the stargate core
        const moteSpread = raw < 0.5 ? 1 - raw * 0.35 : 0.82 + (raw - 0.5) * 3.8;
        for (const m of motes) {
          m.angle += dt * m.speed * (1 + raw * 3.2);
          const mr = m.radius * moteSpread;
          const mx = cx + Math.cos(m.angle) * mr;
          const my = cy + Math.sin(m.angle) * mr * 0.86;
          const ma = Math.max(0, 0.72 * (1 - Math.max(0, raw - 0.7) * 2.2));
          if (ma <= 0.01) continue;
          ctx.globalAlpha = ma;
          ctx.fillStyle = m.color;
          ctx.beginPath();
          ctx.arc(mx, my, m.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        // 4) 3D Volumetric Wormhole Portal Rings rushing toward viewer
        for (const ring of tunnelRings) {
          ring.z -= dt * thrust * 0.48;
          ring.rot += dt * ring.spin * (1 + raw * 2.6);
          if (ring.z <= 0.05) ring.z += 1.5;

          const scale = 0.28 / ring.z;
          const r = scale * fov;
          if (r < 58 || r > maxR * 1.15) continue;

          const depthFade = Math.min(1, (1.55 - ring.z) / 0.55) * Math.min(1, (ring.z - 0.05) / 0.18);
          const alpha = depthFade * (0.14 + raw * 0.28);
          if (alpha <= 0.01) continue;

          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(ring.rot);
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.strokeStyle = `${palette.ring}${alpha.toFixed(3)})`;
          ctx.lineWidth = Math.max(0.9, (1.45 - ring.z) * 2.1);
          ctx.setLineDash([r * 0.34, r * 0.14, r * 0.1, r * 0.18]);
          ctx.stroke();
          ctx.restore();
        }
        ctx.setLineDash([]);

        // 5) 3D Perspective Warp Stars with tapered luminous ribbons & prism split
        const streakScale = 0.045 + Math.pow(raw, 1.75) * 0.32;
        for (let i = 0; i < stars.length; i++) {
          const s = stars[i];
          s.z -= dt * thrust * 0.55;
          if (s.z <= 0.04) {
            stars[i] = spawnStar(false);
            continue;
          }

          const sx = cx + (s.x / s.z) * fov;
          const sy = cy + (s.y / s.z) * fov;
          const tailZ = Math.min(1.7, s.z + streakScale * (0.55 + (1.5 - s.z) * 0.55));
          const px = cx + (s.x / tailZ) * fov;
          const py = cy + (s.y / tailZ) * fov;

          if (
            (sx < -60 && px < -60) ||
            (sx > width + 60 && px > width + 60) ||
            (sy < -60 && py < -60) ||
            (sy > height + 60 && py > height + 60)
          ) {
            continue;
          }

          const depthAlpha = Math.min(1, (1.58 - s.z) * 1.2);
          const lw = Math.min(3.8, s.size * (0.5 + (1.25 / Math.max(0.22, s.z)) * 0.45));

          // Chromatic prism fringe on fast bright foreground streaks
          if (raw > 0.25 && s.z < 0.8 && i % 3 === 0) {
            ctx.beginPath();
            ctx.moveTo(px + 1.6, py);
            ctx.lineTo(sx + 2.6, sy);
            ctx.strokeStyle = `${palette.prismA}${(depthAlpha * raw * 0.42).toFixed(3)})`;
            ctx.lineWidth = lw * 1.45;
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(px - 1.6, py);
            ctx.lineTo(sx - 2.6, sy);
            ctx.strokeStyle = `${palette.prismB}${(depthAlpha * raw * 0.38).toFixed(3)})`;
            ctx.lineWidth = lw * 1.45;
            ctx.stroke();
          }

          const grad = ctx.createLinearGradient(px, py, sx, sy);
          grad.addColorStop(0, "rgba(255,255,255,0)");
          grad.addColorStop(0.52, s.color);
          grad.addColorStop(1, "#ffffff");

          ctx.globalAlpha = Math.min(1, depthAlpha * (0.52 + raw * 0.48));
          ctx.strokeStyle = grad;
          ctx.lineWidth = lw;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(sx, sy);
          ctx.stroke();

          // Luminous star head pinpoint
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(sx, sy, Math.max(0.8, lw * 0.52), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        // 6) Anamorphic cinematic lens flare rising smoothly at climax
        if (raw > 0.46) {
          const flareK = (raw - 0.46) / 0.54;
          const flareW = width * (0.3 + flareK * 0.72);
          const flareH = 3 + flareK * 18;
          const fg = ctx.createLinearGradient(cx - flareW * 0.5, cy, cx + flareW * 0.5, cy);
          fg.addColorStop(0, "rgba(255,255,255,0)");
          fg.addColorStop(0.32, `${palette.flare}${(flareK * 0.36).toFixed(3)})`);
          fg.addColorStop(0.5, `rgba(255,255,255,${(flareK * 0.85).toFixed(3)})`);
          fg.addColorStop(0.68, `${palette.flare}${(flareK * 0.36).toFixed(3)})`);
          fg.addColorStop(1, "rgba(255,255,255,0)");
          ctx.fillStyle = fg;
          ctx.fillRect(cx - flareW * 0.5, cy - flareH * 0.5, flareW, flareH);
        }

        ctx.restore();
      }

      if (raw < 1) {
        warpFrame = requestAnimationFrame(render);
        return;
      }

      if (!climaxTriggered) {
        climaxTriggered = true;
        overlay.classList.add("is-launching");
        finishTimer = window.setTimeout(navigateNow, 260);
      }
    };

    warpFrame = requestAnimationFrame(render);
  }

  function drawMap() {
    if (!map || !canvas || !starView) return;
    const width = map.clientWidth;
    const height = map.clientHeight;
    if (!width || !height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const cx = width / 2;
    const cy = height / 2;
    const radiusX = Math.max(85, Math.min(width * 0.37, 310));
    const radiusY = Math.max(85, Math.min(height * 0.34, 190));
    const isCyber = document.documentElement.dataset.docTheme === "cyber";
    const baseRgb = isCyber ? "255, 174, 26" : "105, 213, 255";
    const accentRgb = isCyber ? "255, 107, 38" : "183, 140, 255";

    const points = nodes.map((node, index) => {
      const angle = -Math.PI / 2 + index * ((Math.PI * 2) / Math.max(nodes.length, 1));
      const manual = manualPositions.get(node);
      const x = manual ? Math.max(34, Math.min(width - 34, manual.x)) : cx + Math.cos(angle) * radiusX;
      const y = manual ? Math.max(34, Math.min(height - 64, manual.y)) : cy + Math.sin(angle) * radiusY;
      node.style.left = `${x}px`;
      node.style.top = `${y}px`;
      return { x, y };
    });

    // Outer constellation ring linking neighbors
    ctx.strokeStyle = `rgba(${baseRgb}, .14)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    points.forEach(({ x, y }, index) => (index ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.stroke();

    // Spokes from owner core to each friend node; hovered link lights up with a luminous beam
    points.forEach(({ x, y }, index) => {
      const active = index === hoveredIndex;
      const grad = ctx.createLinearGradient(cx, cy, x, y);
      grad.addColorStop(0, `rgba(${accentRgb}, ${active ? 0.85 : 0.24})`);
      grad.addColorStop(1, `rgba(${baseRgb}, ${active ? 0.95 : 0.42})`);
      ctx.save();
      if (active) {
        ctx.shadowColor = `rgba(${baseRgb}, 0.85)`;
        ctx.shadowBlur = 12;
      }
      ctx.strokeStyle = grad;
      ctx.lineWidth = active ? 2.2 : 1.15;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.restore();
    });
  }

  function setView(next: boolean) {
    starView = next;
    if (grid) grid.style.display = next ? "none" : "";
    if (mapWrap) mapWrap.style.display = next ? "" : "none";
    mapWrap?.classList.toggle("in-view", next);
    buttons.forEach((button, index) => {
      const active = index === (next ? 1 : 0);
      button.classList.toggle("active", active);
      button.setAttribute("aria-selected", String(active));
      button.tabIndex = active ? 0 : -1;
    });
    thumb?.classList.toggle("is-grid", !next);
    thumb?.classList.toggle("is-starmap", next);
    cancelAnimationFrame(frame);
    if (next) frame = requestAnimationFrame(drawMap);
  }

  buttons.forEach((button, index) => {
    const click = () => setView(index === 1);
    button.addEventListener("click", click);
    cleanups.push(() => button.removeEventListener("click", click));
  });

  cards.forEach((card, index) => {
    const url = friendUrl(card);
    if (!url) return;
    const openFromCard = () => startWarp(card, url, card);
    card.addEventListener("click", openFromCard);
    cleanups.push(() => card.removeEventListener("click", openFromCard));

    const node = nodes[index];
    if (!node) return;
    const openFromNode = () => {
      if (suppressedClicks.has(node)) return;
      startWarp(card, url, node);
    };
    node.setAttribute("role", "link");
    node.setAttribute("tabindex", "0");
    node.setAttribute("aria-label", `访问 ${card.querySelector(".friend-name-text")?.textContent?.trim() || "友站"}`);
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openFromNode();
      }
    };
    const onEnter = () => {
      hoveredIndex = index;
      drawMap();
    };
    const onLeave = () => {
      if (hoveredIndex === index) {
        hoveredIndex = -1;
        drawMap();
      }
    };
    node.addEventListener("click", openFromNode);
    node.addEventListener("keydown", keydown);
    node.addEventListener("pointerenter", onEnter);
    node.addEventListener("pointerleave", onLeave);

    let dragging = false;
    let moved = false;
    let startX = 0;
    let startY = 0;
    const pointerDown = (event: PointerEvent) => {
      if (event.button !== 0 || !map) return;
      dragging = true;
      moved = false;
      startX = event.clientX;
      startY = event.clientY;
      node.setPointerCapture(event.pointerId);
    };
    const pointerMove = (event: PointerEvent) => {
      if (!dragging || !map) return;
      if (Math.hypot(event.clientX - startX, event.clientY - startY) > 4) moved = true;
      if (!moved) return;
      const rect = map.getBoundingClientRect();
      manualPositions.set(node, { x: event.clientX - rect.left, y: event.clientY - rect.top });
      drawMap();
    };
    const pointerUp = (event: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      if (node.hasPointerCapture(event.pointerId)) node.releasePointerCapture(event.pointerId);
      if (!moved) return;
      suppressedClicks.add(node);
      window.setTimeout(() => suppressedClicks.delete(node), 0);
    };
    node.style.touchAction = "none";
    node.addEventListener("pointerdown", pointerDown);
    node.addEventListener("pointermove", pointerMove);
    node.addEventListener("pointerup", pointerUp);
    node.addEventListener("pointercancel", pointerUp);
    cleanups.push(() => {
      node.removeEventListener("click", openFromNode);
      node.removeEventListener("keydown", keydown);
      node.removeEventListener("pointerenter", onEnter);
      node.removeEventListener("pointerleave", onLeave);
      node.removeEventListener("pointerdown", pointerDown);
      node.removeEventListener("pointermove", pointerMove);
      node.removeEventListener("pointerup", pointerUp);
      node.removeEventListener("pointercancel", pointerUp);
      node.removeAttribute("role");
      node.removeAttribute("tabindex");
      node.removeAttribute("aria-label");
      node.style.left = "0px";
      node.style.top = "0px";
      node.style.touchAction = "";
    });
  });

  const reset = () => {
    manualPositions.clear();
    drawMap();
  };
  resetButton?.addEventListener("click", reset);
  cleanups.push(() => resetButton?.removeEventListener("click", reset));

  const resize = () => { if (starView) drawMap(); };
  const onTheme = () => { if (starView) drawMap(); };
  window.addEventListener("resize", resize);
  window.addEventListener("clone:theme-change", onTheme);
  cleanups.push(() => {
    window.removeEventListener("resize", resize);
    window.removeEventListener("clone:theme-change", onTheme);
  });
  setView(false);

  return () => {
    stopWarp?.();
    cancelAnimationFrame(frame);
    cleanups.forEach(cleanup => cleanup());
    if (grid) grid.style.display = "";
    if (mapWrap) mapWrap.style.display = "none";
    canvas?.removeAttribute("style");
  };
}
