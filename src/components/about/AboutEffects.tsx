"use client";

import { useEffect } from "react";

interface Point {
  x: number;
  y: number;
  el: HTMLElement;
  note: string;
}

/**
 * Draws a whisper-light starlight spark weaving softly between the inline
 * frontier keywords in the story text, illuminating each word as it glides by.
 */
export default function AboutEffects() {
  useEffect(() => {
    const stage = document.querySelector<HTMLElement>("[data-ab-weave]");
    const svg = stage?.querySelector<SVGSVGElement>(".ab-weave-svg");
    const readout = stage?.querySelector<HTMLElement>("[data-ab-readout]");
    if (!stage || !svg) return;

    const tokens = Array.from(stage.querySelectorAll<HTMLElement>("[data-ab-token]"));
    if (tokens.length < 2) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let points: Point[] = [];
    let segments: Array<{
      ax: number;
      ay: number;
      cx1: number;
      cy1: number;
      cx2: number;
      cy2: number;
      bx: number;
      by: number;
      len: number;
    }> = [];
    let totalLen = 1;
    let raf = 0;
    let startDelay = 0;
    let pinnedIndex = -1;
    let activeIndex = -1;
    let progress = 0;
    let lastTime = 0;
    let visible = true;

    let shuttleEl: SVGGElement | null = null;
    let haloEl: SVGCircleElement | null = null;
    let tailEl: SVGPathElement | null = null;

    const setActiveToken = (idx: number, updateText = true) => {
      if (idx === activeIndex && !updateText) return;
      activeIndex = idx;
      tokens.forEach((tok, i) => tok.classList.toggle("is-lit", i === idx));
      if (updateText && readout && points[idx]) {
        readout.textContent = points[idx].note;
      }
    };

    const cubicAt = (seg: (typeof segments)[number], t: number) => {
      const mt = 1 - t;
      const mt2 = mt * mt;
      const t2 = t * t;
      return {
        x: mt2 * mt * seg.ax + 3 * mt2 * t * seg.cx1 + 3 * mt * t2 * seg.cx2 + t2 * t * seg.bx,
        y: mt2 * mt * seg.ay + 3 * mt2 * t * seg.cy1 + 3 * mt * t2 * seg.cy2 + t2 * t * seg.by,
      };
    };

    const sampleAt = (dist: number) => {
      let rem = ((dist % totalLen) + totalLen) % totalLen;
      for (let i = 0; i < segments.length; i++) {
        const seg = segments[i];
        if (rem <= seg.len || i === segments.length - 1) {
          const t = seg.len > 0 ? Math.min(1, Math.max(0, rem / seg.len)) : 0;
          return cubicAt(seg, t);
        }
        rem -= seg.len;
      }
      return { x: points[0].x, y: points[0].y };
    };

    const rebuildPath = () => {
      const stageRect = stage.getBoundingClientRect();
      if (stageRect.width < 40 || stageRect.height < 40) return;

      points = tokens.map((el) => {
        const r = el.getBoundingClientRect();
        return {
          x: r.left - stageRect.left + r.width * 0.5,
          y: r.top - stageRect.top + r.height * 0.5,
          el,
          note: el.dataset.abNote || "",
        };
      });

      segments = [];
      totalLen = 0;
      const dParts: string[] = [];

      for (let i = 0; i < points.length; i++) {
        const a = points[i];
        const b = points[(i + 1) % points.length];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const sameLine = Math.abs(dy) < 18;

        let cx1: number, cy1: number, cx2: number, cy2: number;
        if (sameLine) {
          const lift = (i % 2 === 0 ? -1 : 1) * Math.min(22, Math.max(12, Math.abs(dx) * 0.14));
          cx1 = a.x + dx * 0.35;
          cy1 = a.y + lift;
          cx2 = a.x + dx * 0.65;
          cy2 = b.y + lift;
        } else {
          const midY = (a.y + b.y) * 0.5;
          cx1 = a.x + (dx > 0 ? 32 : -28);
          cy1 = midY;
          cx2 = b.x + (dx > 0 ? -32 : 28);
          cy2 = midY;
        }

        const approxLen =
          (Math.hypot(cx1 - a.x, cy1 - a.y) +
            Math.hypot(cx2 - cx1, cy2 - cy1) +
            Math.hypot(b.x - cx2, b.y - cy2) +
            Math.hypot(b.x - a.x, b.y - a.y)) *
          0.5;

        segments.push({ ax: a.x, ay: a.y, cx1, cy1, cx2, cy2, bx: b.x, by: b.y, len: Math.max(24, approxLen) });
        totalLen += Math.max(24, approxLen);

        if (i === 0) dParts.push(`M ${a.x.toFixed(1)} ${a.y.toFixed(1)}`);
        dParts.push(
          `C ${cx1.toFixed(1)} ${cy1.toFixed(1)}, ${cx2.toFixed(1)} ${cy2.toFixed(1)}, ${b.x.toFixed(1)} ${b.y.toFixed(1)}`,
        );
      }

      const fullD = dParts.join(" ");
      svg.setAttribute("viewBox", `0 0 ${Math.round(stageRect.width)} ${Math.round(stageRect.height)}`);
      svg.innerHTML =
        `<defs>` +
          `<radialGradient id="ab-spark-glow" cx="50%" cy="50%" r="50%">` +
            `<stop offset="0%" stop-color="#ffffff" stop-opacity="0.9"/>` +
            `<stop offset="40%" stop-color="var(--clone-accent, #69d5ff)" stop-opacity="0.5"/>` +
            `<stop offset="100%" stop-color="var(--clone-accent, #69d5ff)" stop-opacity="0"/>` +
          `</radialGradient>` +
        `</defs>` +
        `<path d="${fullD}" class="ab-weave-rail"/>` +
        (reduceMotion
          ? ""
          : `<path class="ab-weave-tail" d=""/>` +
            `<circle class="ab-weave-halo" r="15" fill="url(#ab-spark-glow)" cx="-50" cy="-50"/>` +
            `<g class="ab-weave-shuttle" transform="translate(-50 -50)">` +
              `<polygon points="6.5,0 -3.5,-3.2 -1.6,0 -3.5,3.2" class="ab-weave-orb"/>` +
            `</g>`);

      tailEl = svg.querySelector<SVGPathElement>(".ab-weave-tail");
      haloEl = svg.querySelector<SVGCircleElement>(".ab-weave-halo");
      shuttleEl = svg.querySelector<SVGGElement>(".ab-weave-shuttle");
    };

    const tick = (now: number) => {
      raf = window.requestAnimationFrame(tick);
      if (document.hidden || !visible || segments.length === 0) return;

      const dt = lastTime ? Math.min((now - lastTime) / 1000, 0.05) : 1 / 60;
      lastTime = now;

      if (pinnedIndex < 0) {
        const speed = Math.max(92, totalLen / 13.5);
        progress = (progress + dt * speed) % totalLen;
      }

      const head = sampleAt(progress);
      const ahead = sampleAt(progress + 6);
      const angleDeg = (Math.atan2(ahead.y - head.y, ahead.x - head.x) * 180) / Math.PI;
      if (shuttleEl && haloEl) {
        shuttleEl.setAttribute("transform", `translate(${head.x.toFixed(1)} ${head.y.toFixed(1)}) rotate(${angleDeg.toFixed(1)})`);
        haloEl.setAttribute("cx", head.x.toFixed(1));
        haloEl.setAttribute("cy", head.y.toFixed(1));
      }

      if (tailEl) {
        const steps = 10;
        const tailLen = Math.min(72, totalLen * 0.075);
        const pts: string[] = [];
        for (let s = 0; s <= steps; s++) {
          const p = sampleAt(progress - (s / steps) * tailLen);
          pts.push(`${s === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`);
        }
        tailEl.setAttribute("d", pts.join(" "));
      }

      if (pinnedIndex < 0) {
        let nearest = -1;
        let bestDist = 38;
        for (let i = 0; i < points.length; i++) {
          const d = Math.hypot(points[i].x - head.x, points[i].y - head.y);
          if (d < bestDist) {
            bestDist = d;
            nearest = i;
          }
        }
        if (nearest >= 0 && nearest !== activeIndex) {
          setActiveToken(nearest, true);
        }
      }
    };

    const listeners: Array<() => void> = [];
    tokens.forEach((tok, idx) => {
      const enter = () => {
        pinnedIndex = idx;
        setActiveToken(idx, true);
        let acc = 0;
        for (let i = 0; i < idx && i < segments.length; i++) acc += segments[i].len;
        progress = acc;
      };
      const leave = () => {
        if (pinnedIndex === idx) pinnedIndex = -1;
      };
      const click = () => {
        pinnedIndex = pinnedIndex === idx ? -1 : idx;
        setActiveToken(idx, true);
      };
      tok.addEventListener("pointerenter", enter);
      tok.addEventListener("focus", enter);
      tok.addEventListener("pointerleave", leave);
      tok.addEventListener("blur", leave);
      tok.addEventListener("click", click);
      listeners.push(() => {
        tok.removeEventListener("pointerenter", enter);
        tok.removeEventListener("focus", enter);
        tok.removeEventListener("pointerleave", leave);
        tok.removeEventListener("blur", leave);
        tok.removeEventListener("click", click);
      });
    });

    const ro = new ResizeObserver(() => rebuildPath());
    ro.observe(stage);

    const io = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting ?? true;
      },
      { rootMargin: "80px 0px" },
    );
    io.observe(stage);

    rebuildPath();
    if (!reduceMotion) {
      startDelay = window.setTimeout(() => {
        rebuildPath();
        lastTime = performance.now();
        raf = window.requestAnimationFrame(tick);
      }, 950);
    } else {
      setActiveToken(6, true);
    }

    return () => {
      window.clearTimeout(startDelay);
      if (raf) window.cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      listeners.forEach(fn => fn());
    };
  }, []);

  return null;
}
