"use client";

import { useEffect, useRef } from "react";
import { Renderer, Program, Mesh, Triangle, Vec2 } from "ogl";
import { gsap } from "gsap";
import { idle } from "@/engine/idle";
import { prefersReducedMotion } from "@/engine/env";
import type { ThemeName } from "@/lib/format";

interface AuraCanvasProps {
  theme: ThemeName;
  momentum?: number; // e.g. dailyChangePct or totalPnLPct
  seed?: number;
  className?: string;
}

const THEME_RGB: Record<ThemeName, { c1: [number, number, number]; c2: [number, number, number]; c3: [number, number, number] }> = {
  lavanta: {
    c1: [0.067, 0.075, 0.18], // #11132E
    c2: [0.153, 0.118, 0.38], // #271E61
    c3: [0.353, 0.192, 0.58], // #5A3194
  },
  indigo: {
    c1: [0.122, 0.129, 0.231], // #1F213B
    c2: [0.227, 0.18, 0.459],  // #3A2E75
    c3: [0.427, 0.259, 0.639], // #6D42A3
  },
  gece: {
    c1: [0.035, 0.051, 0.114], // #090D1D
    c2: [0.122, 0.094, 0.329], // #1F1854
    c3: [0.345, 0.169, 0.62],  // #582B9E
  },
};

const VERTEX = /* glsl */ `
attribute vec2 position;
attribute vec2 uv;
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform float uTime;
uniform float uSeed;
uniform float uMomentum;
uniform vec2 uMouse;
uniform vec2 uRes;
uniform vec3 uC1;
uniform vec3 uC2;
uniform vec3 uC3;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p *= 2.03;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = vUv;
  float aspect = uRes.x / max(uRes.y, 1.0);
  vec2 p = vec2(uv.x * aspect, uv.y) * 1.45 + vec2(uSeed * 3.1, uSeed * 1.7);

  // Diagonal base indigo gradient matching Stitch Hero tokens
  float diag = clamp(uv.x * 0.68 + (1.0 - uv.y) * 0.52, 0.0, 1.0);
  vec3 base = mix(uC1, uC2, smoothstep(0.0, 0.58, diag));
  base = mix(base, uC3, smoothstep(0.45, 1.0, diag));

  // Calm living atmospheric aurora waves on the single GSAP clock
  float t = uTime * 0.34;
  vec2 drift = vec2(cos(t * 0.75), sin(t * 0.55)) * 0.36 + uMouse * 0.32;
  float w1 = fbm(p + drift + vec2(t * 0.28, -t * 0.18));
  float w2 = fbm(p * 1.35 - drift * 0.75 + vec2(w1 * 1.45, t * 0.22));

  // Luminous specular sheen in upper-right quadrant (preserves AAA text contrast)
  vec2 lightPos = vec2(0.76 + uMouse.x * 0.16 + sin(t * 0.9) * 0.11, 0.74 - uMouse.y * 0.14 + cos(t * 0.75) * 0.09);
  float glow = smoothstep(0.78, 0.0, distance(uv, lightPos));

  // Subtle emerald-violet momentum tint when portfolio is green
  vec3 auraAccent = mix(vec3(0.58, 0.46, 0.98), vec3(0.20, 0.84, 0.64), clamp(uMomentum, 0.0, 1.0) * 0.34);

  vec3 col = base;
  col += (uC3 - uC1) * (w2 - 0.45) * 0.44;
  col += auraAccent * glow * 0.28;

  // Fine film grain to avoid banding
  float grain = (hash(uv * uRes + fract(uTime)) - 0.5) * 0.018;
  col += grain;

  // Keep dark floor for crisp white text legibility
  col = clamp(col, vec3(0.03), vec3(0.58, 0.45, 0.82));
  gl_FragColor = vec4(col, 1.0);
}
`;

export function AuraCanvas({ theme, momentum = 1, seed = 1, className = "" }: AuraCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const programRef = useRef<Program | null>(null);

  useEffect(() => {
    const pal = THEME_RGB[theme];
    if (programRef.current) {
      programRef.current.uniforms.uC1.value = pal.c1;
      programRef.current.uniforms.uC2.value = pal.c2;
      programRef.current.uniforms.uC3.value = pal.c3;
      programRef.current.uniforms.uMomentum.value = momentum >= 0 ? 1 : 0;
    }
  }, [theme, momentum]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || prefersReducedMotion()) return;

    let renderer: Renderer | null = null;
    try {
      renderer = new Renderer({
        dpr: Math.min(window.devicePixelRatio || 1, 1.5),
        alpha: false,
        antialias: false,
        depth: false,
        powerPreference: "low-power",
      });
    } catch {
      return;
    }

    const gl = renderer.gl;
    gl.canvas.style.position = "absolute";
    gl.canvas.style.inset = "0";
    gl.canvas.style.width = "100%";
    gl.canvas.style.height = "100%";
    gl.canvas.style.pointerEvents = "none";
    gl.canvas.setAttribute("aria-hidden", "true");
    host.appendChild(gl.canvas);

    const pal = THEME_RGB[theme];
    const program = new Program(gl, {
      vertex: VERTEX,
      fragment: FRAGMENT,
      uniforms: {
        uTime: { value: 0 },
        uSeed: { value: seed },
        uMomentum: { value: momentum >= 0 ? 1 : 0 },
        uMouse: { value: new Vec2(0, 0) },
        uRes: { value: new Vec2(host.clientWidth || 400, host.clientHeight || 220) },
        uC1: { value: pal.c1 },
        uC2: { value: pal.c2 },
        uC3: { value: pal.c3 },
      },
    });
    programRef.current = program;

    const mesh = new Mesh(gl, { geometry: new Triangle(gl), program });
    let visible = true;

    const resize = () => {
      if (!renderer || !host) return;
      const w = Math.max(1, host.clientWidth);
      const h = Math.max(1, host.clientHeight);
      renderer.setSize(w, h);
      program.uniforms.uRes.value.set(w, h);
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(host);

    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
      },
      { rootMargin: "80px" }
    );
    io.observe(host);

    const tick = (time: number) => {
      if (!renderer || !visible || document.hidden) return;
      program.uniforms.uTime.value = time;
      program.uniforms.uMouse.value.set(idle.x, idle.y);
      renderer.render({ scene: mesh });
    };

    gsap.ticker.add(tick);

    return () => {
      gsap.ticker.remove(tick);
      ro.disconnect();
      io.disconnect();
      programRef.current = null;
      if (gl.canvas.parentNode === host) {
        host.removeChild(gl.canvas);
      }
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seed]);

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-[inherit] ${className}`}
    />
  );
}
