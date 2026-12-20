(() => {
  const canvas = document.getElementById("sky");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let seed = 7;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  let w = 0;
  let h = 0;
  let dpr = 1;
  let stars = [];
  let land = null;

  const drawMoon = (g, x, y, px) => {
    const pattern = [
      "..xxxx..",
      ".xxxxxx.",
      "xxoxxxxx",
      "xxxxxoxx",
      "xxxxxxxx",
      "xoxxxxxx",
      ".xxxxox.",
      "..xxxx..",
    ];
    g.save();
    g.shadowColor = "rgba(224, 210, 255, 0.55)";
    g.shadowBlur = px * 10;
    g.fillStyle = "#ece6f5";
    g.fillRect(x + px, y + px, px * 6, px * 6);
    g.restore();
    pattern.forEach((row, r) => {
      [...row].forEach((c, col) => {
        if (c === ".") return;
        g.fillStyle = c === "o" ? "#c9c0d8" : "#ece6f5";
        g.fillRect(x + col * px, y + r * px, px, px);
      });
    });
  };

  const drawLayer = (g, block, base, amp, color, offset, torches) => {
    const cols = Math.ceil(w / block) + 1;
    const heights = [];
    for (let i = 0; i < cols; i++) {
      const t = i + offset;
      const v = Math.sin(t * 0.11) * 0.5 + Math.sin(t * 0.037 + 1.3) * 0.8 + Math.sin(t * 0.23 + 4) * 0.25;
      heights.push(Math.round((base + v * amp) / block) * block);
    }
    g.fillStyle = color;
    heights.forEach((hy, i) => g.fillRect(i * block, h - hy, block, hy));

    for (let i = 2; i < cols - 2; i += 7 + Math.floor(rand() * 5)) {
      if (rand() > 0.55 || heights[i] !== heights[i + 1]) continue;
      const tx = i * block;
      const ty = h - heights[i];
      const trunk = block * (3 + Math.floor(rand() * 2));
      g.fillStyle = color;
      g.fillRect(tx + block * 0.33, ty - trunk, block * 0.34, trunk);
      g.fillRect(tx - block, ty - trunk - block * 2, block * 3, block * 2);
      g.fillRect(tx - block * 0.5, ty - trunk - block * 3, block * 2, block);
    }

    if (!torches) return;
    for (let i = 3; i < cols - 3; i += 9 + Math.floor(rand() * 10)) {
      const tx = i * block + block * 0.4;
      const ty = h - heights[i] - block * 0.6;
      const size = Math.max(3, block * 0.22);
      g.save();
      g.shadowColor = "rgba(255, 170, 60, 0.9)";
      g.shadowBlur = block * 1.4;
      g.fillStyle = "#ffcf6b";
      g.fillRect(tx, ty, size, size);
      g.restore();
      g.fillStyle = "rgba(255, 190, 90, 0.08)";
      g.fillRect(tx - block, ty - block, block * 2.2, block * 2.2);
    }
  };

  const buildLandscape = () => {
    land = document.createElement("canvas");
    land.width = w * dpr;
    land.height = h * dpr;
    const g = land.getContext("2d");
    g.scale(dpr, dpr);
    g.imageSmoothingEnabled = false;
    seed = 7;
    const unit = Math.max(10, Math.round(w / 110));
    const moonPx = Math.max(5, Math.round(unit * 0.75));
    drawMoon(g, w * 0.76, h * 0.12, moonPx);
    drawLayer(g, unit * 1.0, h * 0.30, h * 0.07, "#2a1940", 0, false);
    drawLayer(g, unit * 1.4, h * 0.21, h * 0.06, "#1c1130", 40, true);
    drawLayer(g, unit * 2.0, h * 0.11, h * 0.05, "#110a1d", 90, true);
  };

  const buildStars = () => {
    seed = 42;
    const count = Math.round((w * h) / 4200);
    stars = Array.from({ length: count }, () => ({
      x: rand() * w,
      y: rand() * h * 0.82,
      s: rand() < 0.88 ? 1.5 : 2.5,
      base: 0.25 + rand() * 0.6,
      speed: 0.5 + rand() * 1.8,
      phase: rand() * Math.PI * 2,
      tint: rand() < 0.15 ? "224,170,255" : "255,255,255",
    }));
  };

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildStars();
    buildLandscape();
    draw(performance.now());
  };

  const sky = () => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "#07050c");
    grad.addColorStop(0.55, "#120a1f");
    grad.addColorStop(1, "#24123a");
    return grad;
  };

  let skyGrad = null;
  const draw = (t) => {
    if (!skyGrad) skyGrad = sky();
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);
    const time = t / 1000;
    for (const st of stars) {
      const a = reduceMotion ? st.base : st.base * (0.55 + 0.45 * Math.sin(time * st.speed + st.phase));
      ctx.fillStyle = `rgba(${st.tint},${a.toFixed(3)})`;
      ctx.fillRect(st.x, st.y, st.s, st.s);
    }
    ctx.drawImage(land, 0, 0, w, h);
  };

  let last = 0;
  const loop = (t) => {
    if (!document.hidden && t - last > 50) {
      draw(t);
      last = t;
    }
    requestAnimationFrame(loop);
  };

  let resizeTimer = 0;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { skyGrad = null; resize(); }, 150);
  });

  resize();
  if (!reduceMotion) requestAnimationFrame(loop);
})();
