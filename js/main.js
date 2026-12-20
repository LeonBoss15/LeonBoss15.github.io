(() => {
  const DISCORD_ID = "1238900288715362452";
  const DISCORD_USERNAME = "you_dontlistenanyways";
  const CONSENT_KEY = "live-status-consent";
  const POLL_MS = 20000;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (id) => document.getElementById(id);

  const el = (tag, props = {}, children = []) => {
    const node = document.createElement(tag);
    Object.assign(node, props);
    for (const child of children) if (child) node.append(child);
    return node;
  };

  const year = $("year");
  if (year) year.textContent = String(new Date().getFullYear());

  /* ---------- Contact ---------- */

  if (DISCORD_ID) {
    document.querySelectorAll("[data-discord-link]").forEach((a) => {
      a.href = `https://discord.com/users/${DISCORD_ID}`;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
    });
  }

  const copyBtn = $("copy-handle");
  if (copyBtn) {
    const label = copyBtn.textContent;
    copyBtn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(DISCORD_USERNAME);
        copyBtn.textContent = "Copied ✔";
      } catch {
        copyBtn.textContent = DISCORD_USERNAME;
      }
      setTimeout(() => { copyBtn.textContent = label; }, 1800);
    });
  }

  /* ---------- 3D skin ---------- */

  const skinCanvas = $("skin");
  const stage = $("skin-stage");
  if (skinCanvas && stage && window.skinview3d) {
    const sv = window.skinview3d;
    try {
      const viewer = new sv.SkinViewer({
        canvas: skinCanvas,
        width: stage.clientWidth,
        height: stage.clientHeight,
        skin: "assets/skin.png",
        model: "auto-detect",
      });
      viewer.fov = 40;
      viewer.zoom = 0.68;
      viewer.controls.enableZoom = false;
      viewer.controls.enablePan = false;
      viewer.autoRotate = !reduceMotion;
      viewer.autoRotateSpeed = 0.6;

      const animations = {
        idle: () => new sv.IdleAnimation(),
        wave: () => new sv.WaveAnimation(),
        walk: () => new sv.WalkingAnimation(),
        run: () => new sv.RunningAnimation(),
        sneak: () => new sv.CrouchAnimation(),
        fly: () => new sv.FlyingAnimation(),
      };
      const setAnim = (name, userChosen) => {
        viewer.animation = reduceMotion && !userChosen ? null : animations[name]();
        document.querySelectorAll(".emote").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.anim === name)));
      };
      setAnim("idle", false);
      document.querySelectorAll(".emote").forEach((b) => b.addEventListener("click", () => setAnim(b.dataset.anim, true)));

      new ResizeObserver(() => viewer.setSize(stage.clientWidth, stage.clientHeight)).observe(stage);
      new IntersectionObserver(([entry]) => { viewer.renderPaused = !entry.isIntersecting; }).observe(stage);
    } catch {
      stage.replaceChildren(el("div", { className: "skin-fallback" }, [el("img", { src: "assets/skin.png", alt: "My Minecraft skin" })]));
    }
  }

  /* ---------- Live Discord presence (Lanyard, only after consent) ---------- */

  const STATUS_TEXT = { online: "online", idle: "idle", dnd: "do not disturb", offline: "offline" };
  const ACTIVITY_LABEL = { 0: "Playing", 1: "Streaming", 2: "Listening to", 3: "Watching", 5: "Competing in" };

  const assetUrl = (activity, key) => {
    const image = activity.assets && activity.assets[key];
    if (!image) return null;
    if (image.startsWith("mp:external/")) return `https://media.discordapp.net/external/${image.slice("mp:external/".length)}`;
    if (image.startsWith("spotify:")) return `https://i.scdn.co/image/${image.slice("spotify:".length)}`;
    if (activity.application_id && /^\d+$/.test(image)) return `https://cdn.discordapp.com/app-assets/${activity.application_id}/${image}.png`;
    return null;
  };

  const formatElapsed = (start) => {
    const s = Math.max(0, Math.floor((Date.now() - start) / 1000));
    const hh = Math.floor(s / 3600);
    const mm = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
    const ss = String(s % 60).padStart(2, "0");
    return `${String(hh).padStart(2, "0")}:${mm}:${ss}`;
  };

  const codeIcon = () => {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    for (const d of ["M16 18l6-6-6-6", "M8 6l-6 6 6 6"]) {
      const p = document.createElementNS(ns, "path");
      p.setAttribute("d", d);
      svg.append(p);
    }
    return svg;
  };

  let tickTimer = null;

  const renderPresence = (data) => {
    const user = data.discord_user || {};
    const status = data.discord_status || "offline";

    $("dc-dot").dataset.status = status;
    $("dc-status").textContent = `· ${STATUS_TEXT[status] || "offline"}`;
    if (user.global_name) $("dc-name").textContent = user.global_name;

    if (user.avatar && user.id) {
      const ext = user.avatar.startsWith("a_") ? "gif" : "webp";
      const img = el("img", {
        className: "dc-avatar",
        id: "dc-avatar",
        src: `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${ext}?size=96`,
        alt: "",
        width: 44,
        height: 44,
      });
      $("dc-avatar").replaceWith(img);
    }

    const activities = Array.isArray(data.activities) ? data.activities : [];
    const custom = activities.find((a) => a.type === 4);
    const customBox = $("dc-custom");
    customBox.replaceChildren();
    if (custom && (custom.state || (custom.emoji && (custom.emoji.id || custom.emoji.name)))) {
      if (custom.emoji && custom.emoji.id) {
        customBox.append(el("img", { src: `https://cdn.discordapp.com/emojis/${custom.emoji.id}.${custom.emoji.animated ? "gif" : "webp"}?size=32`, alt: custom.emoji.name || "" }));
      } else if (custom.emoji && custom.emoji.name) {
        customBox.append(el("span", { textContent: custom.emoji.name }));
      }
      if (custom.state) customBox.append(el("span", { textContent: custom.state }));
      customBox.hidden = false;
    } else {
      customBox.hidden = true;
    }

    const box = $("dc-activity");
    box.replaceChildren();
    clearInterval(tickTimer);

    if (data.listening_to_spotify && data.spotify) {
      const sp = data.spotify;
      const bar = el("i");
      box.append(
        el("div", { className: "dc-act" }, [
          sp.album_art_url ? el("img", { className: "dc-art", src: sp.album_art_url, alt: "" }) : null,
          el("div", { className: "dc-text" }, [
            el("span", { className: "lbl", textContent: "Listening to Spotify" }),
            el("strong", { textContent: sp.song || "" }),
            el("span", { textContent: sp.artist ? `by ${sp.artist}` : "" }),
          ]),
        ]),
        el("div", { className: "dc-progress" }, [bar]),
      );
      const { start, end } = sp.timestamps || {};
      if (start && end) {
        const update = () => { bar.style.width = `${Math.min(100, ((Date.now() - start) / (end - start)) * 100)}%`; };
        update();
        tickTimer = setInterval(update, 1000);
      }
      return;
    }

    const activity = activities.find((a) => a.type !== 4 && a.name !== "Spotify");
    if (!activity) {
      box.append(el("p", { className: "dc-idle", textContent: status === "offline" ? "// offline right now" : "// not in a game right now" }));
      return;
    }

    const artUrl = assetUrl(activity, "large_image");
    const elapsed = el("span", { className: "elapsed" });
    const hasStart = activity.timestamps && activity.timestamps.start;
    box.append(el("div", { className: "dc-act" }, [
      artUrl ? el("img", { className: "dc-art", src: artUrl, alt: "" }) : el("div", { className: "dc-art" }, [codeIcon()]),
      el("div", { className: "dc-text" }, [
        el("span", { className: "lbl", textContent: ACTIVITY_LABEL[activity.type] || "Playing" }),
        el("strong", { textContent: activity.name || "" }),
        activity.details ? el("span", { textContent: activity.details }) : null,
        activity.state ? el("span", { textContent: activity.state }) : null,
        hasStart ? elapsed : null,
      ]),
    ]));
    if (hasStart) {
      const update = () => { elapsed.textContent = `${formatElapsed(activity.timestamps.start)} elapsed`; };
      update();
      tickTimer = setInterval(update, 1000);
    }
  };

  const fetchPresence = async () => {
    try {
      const res = await fetch(`https://api.lanyard.rest/v1/users/${DISCORD_ID}`, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (!json.success) throw new Error("not tracked");
      renderPresence(json.data);
    } catch {
      $("dc-status").textContent = "· status unavailable";
    }
  };

  const startPresence = () => {
    $("dc-consent").hidden = true;
    $("dc-activity").hidden = false;
    fetchPresence();
    setInterval(() => { if (!document.hidden) fetchPresence(); }, POLL_MS);
  };

  if (DISCORD_ID && $("presence")) {
    let consent = false;
    try { consent = localStorage.getItem(CONSENT_KEY) === "1"; } catch { /* storage blocked */ }
    if (consent) {
      startPresence();
    } else {
      $("dc-activity").hidden = true;
      $("dc-consent").hidden = false;
      $("dc-consent-btn").addEventListener("click", () => {
        try { localStorage.setItem(CONSENT_KEY, "1"); } catch { /* storage blocked */ }
        startPresence();
      });
    }
  }

  /* ---------- Minecraft chat demo ---------- */

  const chat = $("mc-chat");
  const typed = $("mc-typed");
  if (!chat || !typed) return;

  const tag = (name) => `<span class="c-d">[</span><span class="c-b">${name}</span><span class="c-d">]</span> `;
  const script = [
    { cmd: "/bal", out: [tag("Eco") + 'Balance: <span class="c-g">$1.52M</span>'] },
    { cmd: "/pay Steve 250k", out: [tag("Eco") + '<span class="c-g">✔</span> You paid <span class="c-l">Steve</span> <span class="c-g">$250K</span>'] },
    { cmd: "/keyall", out: [tag("Crates") + '<span class="c-a">⌛ Keyall</span> in <span class="c-a">12m 40s</span>'] },
    { cmd: "/bounty set Notch 50k", out: [tag("Combat") + '<span class="c-r">⚔</span> Bounty on <span class="c-l">Notch</span> is now <span class="c-g">$50K</span>'] },
    { cmd: "/home base", out: [tag("Homes") + 'Teleporting in <span class="c-y">5s</span>, don\'t move'] },
    { cmd: "/baltop", out: [
      '<span class="c-gold">♛ #1</span> <span class="c-l">Alex</span> <span class="c-d">•</span> <span class="c-g">$84.3M</span>',
      '<span class="c-w">#2</span> <span class="c-l">Steve</span> <span class="c-d">•</span> <span class="c-g">$12.9M</span>',
    ] },
    { cmd: "/sell all", out: [tag("Shop") + '<span class="c-g">✔</span> Sold <span class="c-w">1,728</span> items for <span class="c-g">$41.6K</span>'] },
    { cmd: "/points", out: [tag("Eco") + 'Points: <span class="c-p">★ 340</span>'] },
  ];

  const MAX_LINES = 8;
  const pushLine = (html) => {
    const line = document.createElement("div");
    line.className = "mc-line";
    line.innerHTML = html;
    chat.append(line);
    while (chat.children.length > MAX_LINES) chat.firstChild.remove();
  };
  const echo = (cmd) => `<span class="c-l">Leon</span> <span class="c-d">»</span> <span class="c-w">${cmd}</span>`;

  const PREFILL = 3;
  script.slice(0, PREFILL).forEach((s) => { pushLine(echo(s.cmd)); s.out.forEach(pushLine); });
  if (reduceMotion) return;

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let visible = false;
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }).observe(chat);

  (async () => {
    for (let i = PREFILL; ; i = (i + 1) % script.length) {
      while (!visible || document.hidden) await sleep(400);
      const { cmd, out } = script[i];
      for (let c = 1; c <= cmd.length; c++) {
        typed.textContent = cmd.slice(0, c);
        await sleep(45 + Math.random() * 45);
      }
      await sleep(350);
      typed.textContent = "";
      pushLine(echo(cmd));
      for (const line of out) {
        await sleep(220);
        pushLine(line);
      }
      await sleep(1500);
    }
  })();
})();
