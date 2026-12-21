// The grain ribbons stay in place while the pointer parts them locally.
(() => {
  const canvas = document.getElementById("grain-mass");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, depth: false });
  if (!gl) return;

  // Each row is a thread. Wrapping the columns just outside the viewport
  // lets the points travel along the folds without any per-frame geometry uploads.
  const vertex = `#version 300 es
    precision highp float;
    uniform vec2 grid, screenSize;
    uniform float time, scale, narrow;
    uniform vec3 trail[8];
    out vec4 tint;
    out float softness;

    vec4 random4(uint id) {
      uvec4 n = id * uvec4(4321, 1973, 9277, 2749) + uvec4(5, 17, 37, 59);
      n = (n ^ (n >> 16)) * 0x7feb352du;
      n = (n ^ (n >> 15)) * 0x846ca68bu;
      return vec4(n ^ (n >> 16)) / 4294967295.0;
    }

    void main() {
      float index = float(gl_VertexID);
      float layer = floor(index / (grid.x * grid.y));
      float row = mod(floor(index / grid.x), grid.y);
      float col = mod(index, grid.x);
      vec4 seed = random4(uint(gl_VertexID));
      vec4 dust = random4(uint(gl_VertexID) + 970003u) - 0.5;
      float phase = layer * 2.0944;
      float t = time * 0.46;
      float v = 2.0 * (row + 0.5 + (seed.y - 0.5) * 0.41) / grid.y - 1.0;
      float speed = 0.025 + 0.004 * cos(phase + v * 2.0);
      float x = fract((col + seed.x) / grid.x + speed * time + seed.w * 0.013) * 1.26 - 0.13;

      // Bend three ribbons in depth and roll each cross-section into a shallow arc.
      float roll = 5.4 * x - t * 0.83 + phase;
      float fold = 10.5 * x - t * 1.32 + phase * 0.74;
      float twist = 0.78 * sin(roll) + 0.39 * cos(fold);
      float theta = twist + v * 0.89;
      float width = 0.153 + 0.025 * sin(fold + 0.7) - 0.042 * x;
      float y = 0.108 * cos(roll) + 0.032 * sin(fold)
              + width * (sin(theta) - sin(twist)) / 0.89;
      float z = sin(roll) + 0.83 * (cos(twist) - cos(theta));
      y += 0.018 * sin(fold * 1.66 + v * 2.3 + 0.55 * cos(roll))
         + 0.007 * cos(26.0 * x - t * 1.8 - v * 2.4 + phase);

      vec2 aspect = screenSize / min(screenSize.x, screenSize.y);
      float spine = mix(0.55 + 0.46 * (0.5 - x),
                        min(0.53, 286.0 / screenSize.y) + 0.16 * (0.5 - x) / aspect.y, narrow);
      float lift = 0.025 * sin(5.8 * x - 0.64 * t) + 0.022 * cos(0.68 * t);
      vec2 p = vec2(x + 0.025 * z, spine + (y + lift) * 0.76 / aspect.y);

      // Push radially with a different distance and drift for each grain.
      float radius = min(184.0, min(screenSize.x, screenSize.y) * 0.21);
      float stir = 0.0, weight = 0.0;
      vec2 away = vec2(0.0);
      for (int i = 0; i < 8; ++i) {
        if (trail[i].z < 0.001) continue;
        vec2 d = (p - trail[i].xy) * screenSize / radius;
        float dist = length(d);
        float influence = trail[i].z * (1.0 - smoothstep(0.0, 1.0, dist));
        stir = max(stir, influence);
        away += d * influence / max(0.025, dist);
        weight += influence;
      }
      float edge = pow(abs(v), 6.0);
      vec2 drift = vec2(cos(time * 1.2 + seed.z * 6.28), sin(time + seed.x * 6.28));
      vec2 jitter = dust.xy + dust.zw * 0.56 + drift * 0.21;
      p += jitter * (0.00068 + edge * 0.012) / aspect;
      p += (away / max(0.001, weight) * (0.40 + seed.y * 0.58) + 0.74 * jitter)
           * stir * radius / screenSize;

      // Equal RGB channels keep the changing light on the folds monochrome.
      float shine = 0.5 + 0.23 * cos(5.7 * x + t * 0.59) + 0.3 * sin(theta) + 0.1 * z;
      vec3 color = vec3(mix(0.21, 0.72, smoothstep(0.08, 0.93, shine)));
      float alpha = (0.49 + 0.42 * seed.z) * (0.73 + 0.18 * z);
      alpha *= (1.0 - 0.48 * edge) * mix(0.7, 1.0, abs(cos(theta)));
      // Leave quiet areas behind the portfolio's introduction and its captions.
      float endOfLine = clamp(435.0 / screenSize.x, 0.25, 0.44);
      float copy = (1.0 - smoothstep(endOfLine - 0.04, endOfLine + 0.10, p.x)) *
                   (1.0 - smoothstep(0.61, 0.81, p.y));
      float label = min(abs(p.y - 0.67), abs(p.y - 0.213));
      float caption = (1.0 - smoothstep(0.085, 0.18, abs(p.x - 0.7076))) *
                      (1.0 - smoothstep(0.055, 0.15, label));
      float mobileCopy = 1.0 - smoothstep(240.0, 316.0, p.y * screenSize.y)
                       * smoothstep(0.16, 0.48, p.x);
      alpha *= 1.0 - mix(max(0.61 * copy, 0.68 * caption), 0.55 * mobileCopy, narrow);

      softness = smoothstep(0.45, 1.65, abs(z - 0.25));
      tint = vec4(color, alpha / (1.0 + 0.75 * softness));
      gl_Position = vec4(p.x * 2.0 - 1.0, 1.0 - p.y * 2.0, 0.0, 1.0);
      gl_PointSize = scale * (1.5 + seed.w * 0.78 + softness * 1.36);
    }`;

  const fragment = `#version 300 es
    precision mediump float;
    in vec4 tint;
    in float softness;
    out vec4 result;
    void main() {
      vec2 p = gl_PointCoord - 0.5;
      float a = tint.a * (1.0 - smoothstep(0.0, 0.22 - 0.065 * softness, dot(p, p)));
      result = vec4(tint.rgb * a, a);
    }`;

  let program, uniforms, count, animation = 0, timer = 0;
  let lastTime = 0, time = 0, lastSample = 0, hovering = false;
  const trail = new Float32Array(8 * 3);
  const compact = matchMedia("(max-width: 839px), (max-height: 579px)");

  function init() {
    program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      program = null;
      return;
    }
    gl.useProgram(program);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    uniforms = {};
    for (const key of ["grid", "screenSize", "time", "scale", "narrow", "trail"]) {
      uniforms[key] = gl.getUniformLocation(program, key);
    }
    resize();
  }

  function resize() {
    if (!program) return;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (w === 0 || h === 0) return;
    const dpr = Math.min(devicePixelRatio, 2, 2880 / Math.max(w, h));
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const budget = Math.min(1, Math.sqrt(1480000 / (w * h)));
    const cols = Math.ceil(w * 1.37 * budget);
    const rows = Math.ceil(h * (compact.matches ? 0.063 : 0.097) * budget);
    count = 3 * cols * rows;
    gl.uniform2f(uniforms.grid, cols, rows);
    gl.uniform2f(uniforms.screenSize, w, h);
    gl.uniform1f(uniforms.scale, dpr / budget);
    gl.uniform1f(uniforms.narrow, compact.matches ? 1 : 0);
    reset();
  }

  function reset() {
    cancelAnimationFrame(animation);
    clearTimeout(timer);
    hovering = false;
    trail.fill(0);
    if (!program || document.hidden) return;
    lastTime = performance.now();
    draw();
    if (!reduced.matches) animation = requestAnimationFrame(animate);
  }

  function draw() {
    gl.uniform1f(uniforms.time, time);
    gl.uniform3fv(uniforms.trail, trail);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.POINTS, 0, count);
  }

  function animate(now) {
    const dt = Math.min(Math.max(now - lastTime, 0), 66) / 1000;
    lastTime = now;
    time += dt * 0.28;
    const decay = Math.exp(-dt * 4.3);
    if (hovering) trail[2] += (1 - trail[2]) * (1 - Math.exp(-dt * 14));
    for (let i = hovering ? 5 : 2; i < trail.length; i += 3) trail[i] *= decay;
    draw();
    // The slow ambient motion needs fewer frames than a pointer sweep.
    if (now - lastSample < 900) animation = requestAnimationFrame(animate);
    else timer = setTimeout(() => animate(performance.now()), 33);
  }

  function stir(event) {
    if (!event.isPrimary || !program || reduced.matches || document.hidden) return;
    if (event.target.closest?.("dialog")) return release();
    const now = performance.now();
    if (!hovering || now - lastSample > 45) {
      trail.copyWithin(3, 0, trail.length - 3);
      lastSample = now;
    }
    trail[0] = event.clientX / innerWidth;
    trail[1] = event.clientY / innerHeight;
    if (!hovering) trail[2] = event.pointerType === "touch" ? 0.8 : 0;
    hovering = true;
  }

  function release() {
    if (hovering) lastSample = performance.now();
    hovering = false;
  }

  window.addEventListener("pointerdown", stir, { passive: true });
  window.addEventListener("pointermove", stir, { passive: true });
  window.addEventListener("pointerup", e => { if (e.isPrimary && e.pointerType !== "mouse") release(); });
  window.addEventListener("pointerout", e => { if (e.isPrimary && !e.relatedTarget) release(); });
  window.addEventListener("pointercancel", release);
  window.addEventListener("blur", release);
  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", reset);
  reduced.addEventListener("change", reset);
  canvas.addEventListener("webglcontextlost", event => {
    event.preventDefault();
    program = null;
    reset();
  });
  canvas.addEventListener("webglcontextrestored", init);
  init();
})();
