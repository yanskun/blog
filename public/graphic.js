(() => {
  const root = document.documentElement;
  const originalToggle = document.querySelector("[data-mode-toggle]");
  if (!originalToggle) return;

  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  const FONT_LINK_ID = "rpg-pixel-fonts";
  const FONT_URL =
    "https://fonts.googleapis.com/css2?family=DotGothic16&family=Press+Start+2P&display=swap";

  let isGraphic = false;
  let initialized = false;
  let fontsLoaded = false;
  let seEnabled = false;
  let audioCtx = null;

  let rpgRoot = null;
  let transitionEl = null;
  let msgEl = null;
  let typeTimer = null;
  let rafId = null;
  let lastTime = 0;

  let pageKind = "home";
  let currentCommandIndex = 0;
  let currentTabIndex = 0;
  let selectedQuestIndex = 0;

  // Stage canvas state (true low-res pixel art scaled cleanly)
  const STAGE_W = 320;
  let stageH = 112;
  let stageCanvas = null;
  let stageCtx = null;
  let stageTime = 0;
  let clouds = [];
  let ideaTimer = 0;
  let lastZone = "road";
  let commuteDestination = "office";
  let commuteToggleBtn = null;

  const hero = {
    x: 56,
    targetX: 224,
    y: 0,
    vy: 0,
    facing: 1,
    walkPhase: 0,
    walking: false,
    speech: "",
    speechTimer: 0,
  };

  const keys = { left: false, right: false };

  const slime = {
    x: 215,
    hitTimer: 0,
    hopPhase: 0,
  };

  /* ------------------------------------------------------------------------
     Pixel Art Sprites
     ------------------------------------------------------------------------ */

  const HERO_PALETTE = {
    ".": null,
    K: "#090d1c",
    H: "#2f6b47", // cap / outdoor jacket green
    h: "#4ea36b", // jacket highlight
    S: "#ffd7b5", // skin
    s: "#e0aa84", // skin shadow
    E: "#141d38", // eyes / hair
    C: "#f7d046", // scarf / badge gold
    P: "#2f4d8a", // pants
    B: "#5a3925", // boots
  };

  const HERO_IDLE = [
    "....KKKKKK......",
    "...KHHHHHHK.....",
    "..KHHhhhhHHK....",
    "..KKKKKKKKKK....",
    "...KSSSSSSK.....",
    "...KSEKSESK.....",
    "...KSSSSSSK.....",
    "....KCCCCK......",
    "...KHHHHHHK.....",
    "..KHhHHHHhHK....",
    "..KSHHHHHHSK....",
    "...KPPPPPPK.....",
    "...KPPKKPPK.....",
    "...KPP..PPK.....",
    "..KBBK..KBBK....",
    "..KKKK..KKKK....",
  ];

  const HERO_WALK = [
    "....KKKKKK......",
    "...KHHHHHHK.....",
    "..KHHhhhhHHK....",
    "..KKKKKKKKKK....",
    "...KSSSSSSK.....",
    "...KSEKSESK.....",
    "...KSSSSSSK.....",
    "....KCCCCK......",
    "...KHHHHHHK.....",
    "..KSHHHHHhHK....",
    "...KHHHHHHSK....",
    "...KPPPPPPK.....",
    "..KPPK..KPPK....",
    "..KBBK...KBBK...",
    "..KKKK...KKKK...",
    "................",
  ];

  const HERO_JUMP = [
    "....KKKKKK......",
    "...KHHHHHHK.....",
    "..KHHhhhhHHK....",
    "..KKKKKKKKKK....",
    "...KSSSSSSK.....",
    "...KSEKSESK.....",
    "...KSSSSSSK.....",
    "..KSKCCCCKSK....",
    "..KHHHHHHHHK....",
    "...KHHHHHHK.....",
    "...KPPPPPPK.....",
    "..KPPK..KPPK....",
    ".KBBK....KBBK...",
    ".KKKK....KKKK...",
    "................",
    "................",
  ];

  const BIKE_PALETTE = {
    ...HERO_PALETTE,
    F: "#52b8ff", // crossbike frame
    W: "#eef3ff", // wheel rim & spokes
    G: "#9cb0d9", // handlebar & fork
  };

  const BIKE_HERO_A = [
    "......KKKKKK........",
    ".....KHHHHHHK.......",
    "....KHHhhhhHHK......",
    "....KKKKKKKKKK......",
    ".....KSSSSSSK.......",
    ".....KSSKSESK.......",
    ".....KSSSSSSK.......",
    "......KCCCCK........",
    ".....KHHHHHHKK......",
    ".....KHHhHHHHGK.....",
    "....KPPKHHHH.KGG....",
    "...KPP..KPP...KF....",
    "..KKKK..KFFKKKKFK...",
    ".KWWWWK..KFF..KWWWWK",
    "KWKKKKWK.KFK.KWKKKKWK",
    "KWKWKKWK..K..KWKKWKWK",
    ".KWWWWK.......KWWWWK",
    "..KKKK.........KKKK.",
  ];

  const BIKE_HERO_B = [
    "......KKKKKK........",
    ".....KHHHHHHK.......",
    "....KHHhhhhHHK......",
    "....KKKKKKKKKK......",
    ".....KSSSSSSK.......",
    ".....KSSKSESK.......",
    ".....KSSSSSSK.......",
    "......KCCCCK........",
    ".....KHHHHHHKK......",
    ".....KHHhHHHHGK.....",
    ".....KPPKHHH.KGG....",
    "....KPP..KPP..KF....",
    "..KKKK..KFFKKKKFK...",
    ".KWWWWK..KFF..KWWWWK",
    "KWKKWKWK.KFK.KWKWKKWK",
    "KWKKKKWK..K..KWKKKKWK",
    ".KWWWWK.......KWWWWK",
    "..KKKK.........KKKK.",
  ];

  const BIKE_HERO_JUMP = [
    "......KKKKKK........",
    ".....KHHHHHHK.......",
    "....KHHhhhhHHK......",
    "....KKKKKKKKKK......",
    ".....KSSSSSSK.......",
    ".....KSSKSESK.......",
    ".....KSSSSSSK.......",
    "......KCCCCK........",
    ".....KHHHHHHKK......",
    ".....KHHhHHHHGK.....",
    "....KPPKHHHH.KGG....",
    "...KPP..KPP...KF....",
    "..KKKK..KFFKKKKFK...",
    ".KWWWWK..KFF.KWWWWK.",
    "KWKKKKWK.KFK.KWKWKWK",
    ".KWWWWK...K...KWWWWK",
    "..KKKK.........KKKK.",
    "....................",
  ];

  const IDEA_BULB_PALETTE = {
    ".": null,
    K: "#090d1c",
    Y: "#f7d046",
    W: "#ffffff",
    G: "#9cb0d9",
  };

  const IDEA_BULB = [
    "....Y....",
    ".Y..K..Y.",
    "...KYK...",
    "..KYWYK..",
    "..KYYYK..",
    "...KYK...",
    "...KGK...",
    "....K....",
  ];

  const PORTRAIT_SPRITE = [
    "...KKKKKKKKKK...",
    "..KHHHHHHHHHHK..",
    ".KHHhhhhhhhhHHK.",
    ".KHHHHHHHHHHHHK.",
    ".KKKKKKKKKKKKKK.",
    "..KSSSSSSSSSSK..",
    "..KSSEKKKKESSK..",
    "..KSSEKSKSESSK..",
    "..KSSSSSSSSSSK..",
    "..KSSsSSSSsSSK..",
    "...KSSKKKKSSK...",
    "...KCCCCCCCCK...",
    "..KHHHHHHHHHHK..",
    ".KHHhHHHHHHhHHK.",
    ".KHHHHHHHHHHHHK.",
    ".KKKKKKKKKKKKKK.",
  ];

  const SLIME_PALETTE = {
    ".": null,
    K: "#080c1c",
    B: "#3e8ef7",
    L: "#82ccff",
    W: "#ffffff",
    R: "#ff6262",
  };

  const SLIME_A = [
    "......KKKK......",
    "....KKBBBBKK....",
    "...KBLLBBBBBK...",
    "..KBLWBBBBBBBK..",
    ".KBBBBBBBBBBBBK.",
    ".KBBKWWBBKWWBBK.",
    "KBBBKWKBBKWKBBBK",
    "KBBBBBBBBBBBBBBK",
    "KBBBBBRRRRBBBBBK",
    ".KBBBBBBBBBBBBK.",
    "..KKKKKKKKKKKK..",
    "................",
  ];

  const SLIME_B = [
    "................",
    ".....KKKKKK.....",
    "...KKBBBBBBKK...",
    "..KBLWBBBBBBBK..",
    ".KBLBBBBBBBBBBK.",
    "KBBBKWWBBKWWBBBK",
    "KBBBKWKBBKWKBBBK",
    "KBBBBBBBBBBBBBBK",
    "KBBBBBRRRRBBBBBK",
    "KBBBBBBBBBBBBBBK",
    ".KKKKKKKKKKKKKK.",
    "................",
  ];

  const MINI_ICONS = {
    bike: {
      palette: { ".": null, C: "#52b8ff", W: "#eef3ff", G: "#f7d046" },
      grid: [
        "....GG..",
        "..CCCC..",
        ".C..C.C.",
        "WW..C.WW",
        "WW....WW",
        ".WW..WW.",
        "........",
        "........",
      ],
    },
    camp: {
      palette: { ".": null, Y: "#f7d046", O: "#ff9442", R: "#ff5b5b", B: "#8a5a36" },
      grid: [
        "...Y....",
        "..YYO...",
        ".YOORO..",
        ".OORRO..",
        "..RRRR..",
        ".BB..BB.",
        "BBBBBBBB",
        "........",
      ],
    },
    game: {
      palette: { ".": null, W: "#eef3ff", D: "#6b85bc", R: "#ff6262", G: "#4cd964" },
      grid: [
        "........",
        ".WWWWWW.",
        "WWDDDDWW",
        "WDDWDGRW",
        "WWDDDDWW",
        ".WW..WW.",
        "........",
        "........",
      ],
    },
    sake: {
      palette: { ".": null, W: "#eef3ff", B: "#52b8ff", G: "#f7d046" },
      grid: [
        "..WW....",
        "..WW....",
        ".WBBW...",
        ".WWWW...",
        ".WWWW.GG",
        ".WWWW.GG",
        "..WW....",
        "........",
      ],
    },
  };

  function drawSprite(ctx, grid, palette, ox, oy, scale = 1, flipX = false) {
    const rows = grid.length;
    const cols = grid[0].length;
    for (let r = 0; r < rows; r += 1) {
      const line = grid[r];
      for (let c = 0; c < cols; c += 1) {
        const ch = line[c];
        const color = palette[ch];
        if (!color) continue;
        ctx.fillStyle = color;
        const dx = flipX ? cols - 1 - c : c;
        ctx.fillRect(
          Math.round(ox + dx * scale),
          Math.round(oy + r * scale),
          scale,
          scale
        );
      }
    }
  }

  function createMiniIconCanvas(kind) {
    const spec = MINI_ICONS[kind];
    const c = document.createElement("canvas");
    c.width = 8;
    c.height = 8;
    c.className = "rpg-chip-icon";
    c.setAttribute("aria-hidden", "true");
    const cx = c.getContext("2d");
    if (cx && spec) {
      drawSprite(cx, spec.grid, spec.palette, 0, 0, 1);
    }
    return c;
  }

  function createPortraitCanvas() {
    const c = document.createElement("canvas");
    c.width = 16;
    c.height = 16;
    c.className = "rpg-portrait-canvas";
    c.setAttribute("aria-hidden", "true");
    const cx = c.getContext("2d");
    if (cx) {
      drawSprite(cx, PORTRAIT_SPRITE, HERO_PALETTE, 0, 0, 1);
    }
    return c;
  }

  /* ------------------------------------------------------------------------
     8-bit Web Audio Synthesizer (Muted by default, opt-in via SE toggle)
     ------------------------------------------------------------------------ */

  function ensureAudio() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioCtx) {
      audioCtx = new AudioCtx();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(freqStart, freqEnd, duration, type = "square", gainPeak = 0.06, delay = 0) {
    if (!seEnabled) return;
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  function playSfx(kind) {
    if (!seEnabled) return;
    if (kind === "cursor") {
      playTone(760, 760, 0.045, "square", 0.045);
    } else if (kind === "select") {
      playTone(587, 587, 0.055, "square", 0.055, 0);
      playTone(880, 880, 0.085, "square", 0.055, 0.055);
    } else if (kind === "jump") {
      playTone(260, 680, 0.13, "square", 0.05);
    } else if (kind === "cancel") {
      playTone(440, 220, 0.09, "triangle", 0.06);
    } else if (kind === "powerup") {
      playTone(523, 523, 0.06, "square", 0.05, 0);
      playTone(659, 659, 0.06, "square", 0.05, 0.06);
      playTone(784, 784, 0.06, "square", 0.05, 0.12);
      playTone(1046, 1046, 0.14, "square", 0.055, 0.18);
    }
  }

  /* ------------------------------------------------------------------------
     Dynamic Pixel Font Loading (Loaded only on first Graphic activation)
     ------------------------------------------------------------------------ */

  function ensurePixelFonts() {
    if (fontsLoaded || document.getElementById(FONT_LINK_ID)) {
      fontsLoaded = true;
      return;
    }
    fontsLoaded = true;
    const link = document.createElement("link");
    link.id = FONT_LINK_ID;
    link.rel = "stylesheet";
    link.href = FONT_URL;
    document.head.append(link);
  }

  /* ------------------------------------------------------------------------
     Extract Content from Minimal HTML (Single Source of Truth)
     ------------------------------------------------------------------------ */

  function detectPageKind() {
    if (document.title.includes("404")) return "404";
    if (window.location.pathname.startsWith("/about")) return "about";
    return "home";
  }

  function extractSiteData() {
    const main = document.querySelector("main.container");
    const h1 = main?.querySelector("h1")?.textContent?.trim() || "yanskun";
    const subtitle = main?.querySelector(".subtitle")?.textContent?.trim() || "Software Engineer";
    const bio = main?.querySelector(".bio")?.textContent?.trim() || "";
    const leadParagraphs = Array.from(main?.querySelectorAll(".lead p") || []).map((p) =>
      p.textContent.trim()
    );

    const links = Array.from(main?.querySelectorAll(".links a") || []).map((a) => ({
      label: a.textContent.trim(),
      href: a.getAttribute("href") || "#",
    }));

    const careers = Array.from(main?.querySelectorAll(".career-list > li") || []).map((li, idx) => ({
      index: idx,
      company: li.querySelector(".career-company")?.textContent?.trim() || "",
      period: li.querySelector(".career-period")?.textContent?.trim() || "",
      role: li.querySelector(".career-role")?.textContent?.trim() || "",
      desc: li.querySelector(".career-desc")?.textContent?.trim() || "",
      bullets: Array.from(li.querySelectorAll(".career-bullets li")).map((b) =>
        b.textContent.trim()
      ),
    }));

    const sections = {};
    for (const sec of Array.from(main?.querySelectorAll("section.section") || [])) {
      const heading = sec.querySelector(".section-title")?.textContent?.trim() || "";
      const items = Array.from(sec.querySelectorAll(".item-list > li")).map((li) => ({
        title: li.querySelector(".item-title")?.textContent?.trim() || "",
        html: li.querySelector(".item-body")?.innerHTML?.trim() || "",
      }));
      const stacks = Array.from(sec.querySelectorAll(".stack-list > div")).map((row) => ({
        slot: row.querySelector("dt")?.textContent?.trim() || "",
        values: (row.querySelector("dd")?.textContent?.trim() || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      }));
      sections[heading] = { items, stacks };
    }

    return { h1, subtitle, bio, leadParagraphs, links, careers, sections };
  }

  function calcCareerLevel(careers) {
    const years = careers
      .map((c) => Number.parseInt(c.period.slice(0, 4), 10))
      .filter((y) => Number.isFinite(y));
    const startYear = years.length ? Math.min(...years) : 2018;
    return Math.max(1, new Date().getFullYear() - startYear);
  }

  /* ------------------------------------------------------------------------
     Typewriter RPG Message Window
     ------------------------------------------------------------------------ */

  function setMessage(text, instant = false) {
    if (!msgEl) return;
    window.clearInterval(typeTimer);
    const full = `* ${text}`;
    if (instant || reducedMotionQuery.matches) {
      msgEl.textContent = full;
      return;
    }
    msgEl.textContent = "";
    let i = 0;
    typeTimer = window.setInterval(() => {
      i += 1;
      msgEl.textContent = full.slice(0, i);
      if (i >= full.length) {
        window.clearInterval(typeTimer);
      }
    }, 18);
  }

  /* ------------------------------------------------------------------------
     Pixel-Art Field Renderer (Bicycle Commute & 404 Dungeon)
     ------------------------------------------------------------------------ */

  function seedStage() {
    clouds = [
      { x: 34, y: 12, w: 26, speed: 4.5 },
      { x: 148, y: 18, w: 34, speed: 3.2 },
      { x: 248, y: 10, w: 22, speed: 5.1 },
    ];
    ideaTimer = 0;
    lastZone = "home";
    commuteDestination = "office";
    if (pageKind === "404") {
      hero.x = 86;
      hero.targetX = 86;
    } else {
      // Start in front of HOME and commute toward OFFICE
      hero.x = 58;
      hero.targetX = 228;
    }
    hero.y = 0;
    hero.vy = 0;
    hero.facing = 1;
    syncCommuteToggleLabel();
  }

  function syncCommuteToggleLabel() {
    if (!commuteToggleBtn) return;
    if (commuteDestination === "office") {
      commuteToggleBtn.textContent = "◀ HOME へ かえる";
      commuteToggleBtn.setAttribute("aria-label", "自宅へ帰る");
    } else {
      commuteToggleBtn.textContent = "OFFICE へ しゅっぱつ ▶";
      commuteToggleBtn.setAttribute("aria-label", "会社へ出社する");
    }
  }

  function goToDestination(dest, announce = true) {
    commuteDestination = dest;
    syncCommuteToggleLabel();
    if (dest === "office") {
      hero.targetX = 228;
      ideaTimer = 3.2;
      playSfx("select");
      if (announce) {
        setMessage("オフィス（OFFICE）へ 出社！ ざつだん から 偶発的な アイデア が ひらめいた！");
      }
    } else {
      hero.targetX = 56;
      ideaTimer = 0;
      playSfx("cursor");
      if (announce) {
        setMessage("じたく（HOME）へ きたく！ リモート での しゅうちゅう や きゅうけい も たいせつ。");
      }
    }
  }

  function triggerJump() {
    if (hero.y === 0) {
      hero.vy = 118;
      playSfx("jump");
    }
  }

  function updateStage(dt) {
    stageTime += dt;

    // Horizontal ride / walk
    const speed = pageKind === "404" ? 74 : 92;
    if (keys.left) {
      hero.x -= speed * dt;
      hero.targetX = hero.x;
      hero.facing = -1;
      hero.walking = true;
    } else if (keys.right) {
      hero.x += speed * dt;
      hero.targetX = hero.x;
      hero.facing = 1;
      hero.walking = true;
    } else {
      const dx = hero.targetX - hero.x;
      if (Math.abs(dx) > 1.5) {
        hero.facing = dx > 0 ? 1 : -1;
        hero.x += Math.sign(dx) * Math.min(Math.abs(dx), speed * dt);
        hero.walking = true;
      } else {
        hero.walking = false;
      }
    }

    const minX = pageKind === "404" ? 18 : 54;
    const maxX = pageKind === "404" ? STAGE_W - 34 : 234;
    hero.x = Math.max(minX, Math.min(maxX, hero.x));
    if (hero.walking) {
      hero.walkPhase += dt * 11;
    }

    // Trigger idea lightbulb when arriving at OFFICE & sync toggle when reaching HOME/OFFICE
    if (pageKind !== "404") {
      const currentZone = hero.x >= 218 ? "office" : hero.x <= 66 ? "home" : "road";
      if (currentZone === "office" && lastZone !== "office") {
        ideaTimer = 3.2;
        commuteDestination = "office";
        syncCommuteToggleLabel();
      } else if (currentZone === "home" && lastZone !== "home") {
        commuteDestination = "home";
        syncCommuteToggleLabel();
      }
      lastZone = currentZone;
      if (ideaTimer > 0) {
        ideaTimer = Math.max(0, ideaTimer - dt);
      }

      for (const cl of clouds) {
        cl.x += cl.speed * dt;
        if (cl.x > STAGE_W + 10) {
          cl.x = -cl.w - 6;
        }
      }
    }

    // Jump physics
    if (hero.y > 0 || hero.vy > 0) {
      hero.y += hero.vy * dt;
      hero.vy -= 360 * dt;
      if (hero.y <= 0) {
        hero.y = 0;
        hero.vy = 0;
      }
    }

    if (hero.speechTimer > 0) {
      hero.speechTimer = Math.max(0, hero.speechTimer - dt);
    }

    // 404 slime hop
    slime.hopPhase += dt * 4.5;
    if (slime.hitTimer > 0) {
      slime.hitTimer = Math.max(0, slime.hitTimer - dt);
    }
  }

  function drawCommuteScene(ctx) {
    const roadTop = stageH - 18;
    const sidewalkY = roadTop - 6;

    // 4-band morning-to-sky pixel gradient
    const skyH = sidewalkY;
    const b1 = Math.floor(skyH * 0.28);
    const b2 = Math.floor(skyH * 0.56);
    const b3 = Math.floor(skyH * 0.8);
    const bands = [
      { y: 0, h: b1, c: "#192957" },
      { y: b1, h: b2 - b1, c: "#294682" },
      { y: b2, h: b3 - b2, c: "#4870ad" },
      { y: b3, h: skyH - b3, c: "#d99268" },
    ];
    for (const b of bands) {
      ctx.fillStyle = b.c;
      ctx.fillRect(0, b.y, STAGE_W, Math.max(0, b.h));
    }
    // Checkerboard pixel dither seams
    ctx.fillStyle = "#294682";
    for (let x = 0; x < STAGE_W; x += 2) ctx.fillRect(x, b1 - 1, 1, 1);
    ctx.fillStyle = "#4870ad";
    for (let x = 1; x < STAGE_W; x += 2) ctx.fillRect(x, b2 - 1, 1, 1);
    ctx.fillStyle = "#d99268";
    for (let x = 0; x < STAGE_W; x += 2) ctx.fillRect(x, b3 - 1, 1, 1);

    // Pixel morning sun
    const sunY = Math.max(14, b3 - 8);
    ctx.fillStyle = "#f7d046";
    ctx.fillRect(154, sunY - 5, 12, 10);
    ctx.fillRect(156, sunY - 7, 8, 14);
    ctx.fillStyle = "#fff1a8";
    ctx.fillRect(157, sunY - 4, 6, 6);

    // Drifting pixel clouds
    for (const cl of clouds) {
      const cx = Math.round(cl.x);
      const cy = Math.round(cl.y);
      ctx.fillStyle = "#eef4ff";
      ctx.fillRect(cx + 4, cy, cl.w - 8, 4);
      ctx.fillRect(cx, cy + 3, cl.w, 4);
      ctx.fillStyle = "#b8c8e8";
      ctx.fillRect(cx + 2, cy + 6, cl.w - 4, 2);
    }

    // Distant Tokyo skyline silhouette
    const skyline = [
      [70, 18, 12],
      [84, 26, 10],
      [97, 15, 14],
      [114, 22, 11],
      [130, 30, 9],
      [176, 20, 12],
      [192, 28, 10],
      [206, 17, 13],
      [223, 24, 12],
    ];
    ctx.fillStyle = "#263a69";
    for (const [bx, bh, bw] of skyline) {
      ctx.fillRect(bx, sidewalkY - bh, bw, bh);
    }
    // Tiny silhouette tower in the distance
    ctx.fillStyle = "#31497d";
    ctx.fillRect(145, sidewalkY - 34, 2, 34);
    ctx.fillRect(143, sidewalkY - 20, 6, 2);
    ctx.fillRect(142, sidewalkY - 12, 8, 12);

    // Sidewalk & curb
    ctx.fillStyle = "#48577a";
    ctx.fillRect(0, sidewalkY, STAGE_W, 5);
    ctx.fillStyle = "#7a8bb0";
    ctx.fillRect(0, sidewalkY + 5, STAGE_W, 1);

    // Street trees & lamps along commute path
    const treeXs = [78, 124, 174, 218];
    for (const tx of treeXs) {
      ctx.fillStyle = "#61412b";
      ctx.fillRect(tx, sidewalkY - 9, 2, 9);
      ctx.fillStyle = "#246641";
      ctx.fillRect(tx - 4, sidewalkY - 17, 10, 9);
      ctx.fillStyle = "#388c59";
      ctx.fillRect(tx - 3, sidewalkY - 19, 8, 5);
    }
    for (const lx of [102, 198]) {
      ctx.fillStyle = "#6d7fa6";
      ctx.fillRect(lx, sidewalkY - 22, 2, 22);
      ctx.fillRect(lx, sidewalkY - 22, 5, 2);
      ctx.fillStyle = "#f7e27c";
      ctx.fillRect(lx + 3, sidewalkY - 20, 2, 2);
    }

    // Asphalt road & dashed center line
    ctx.fillStyle = "#1f2538";
    ctx.fillRect(0, roadTop, STAGE_W, stageH - roadTop);
    ctx.fillStyle = "#dce4f7";
    for (let x = 6; x < STAGE_W; x += 20) {
      ctx.fillRect(x, roadTop + 8, 10, 2);
    }

    // Left: HOME (warm pixel house)
    const homeX = 10;
    const homeW = 38;
    const homeH = 26;
    const homeTop = sidewalkY - homeH;
    // House body
    ctx.fillStyle = "#ebe3cf";
    ctx.fillRect(homeX, homeTop, homeW, homeH);
    ctx.fillStyle = "#c9be9f";
    ctx.fillRect(homeX, homeTop, homeW, 2);
    // Pitched roof
    for (let r = 0; r < 14; r += 1) {
      const inset = 13 - r;
      ctx.fillStyle = r % 3 === 0 ? "#c95a3c" : "#a8442a";
      ctx.fillRect(homeX - 3 + inset, homeTop - 14 + r, homeW + 6 - inset * 2, 1);
    }
    // Chimney
    ctx.fillStyle = "#8a3622";
    ctx.fillRect(homeX + 27, homeTop - 13, 5, 8);
    // Warm lit window & front door
    ctx.fillStyle = "#090d1c";
    ctx.fillRect(homeX + 5, homeTop + 7, 11, 10);
    ctx.fillStyle = "#f7d046";
    ctx.fillRect(homeX + 6, homeTop + 8, 9, 8);
    ctx.fillStyle = "#a8442a";
    ctx.fillRect(homeX + 10, homeTop + 8, 1, 8);
    ctx.fillRect(homeX + 6, homeTop + 12, 9, 1);
    ctx.fillStyle = "#6e4226";
    ctx.fillRect(homeX + 22, homeTop + 10, 10, 16);
    ctx.fillStyle = "#f7d046";
    ctx.fillRect(homeX + 29, homeTop + 17, 2, 2);
    // Red mailbox next to house
    ctx.fillStyle = "#6b7b9e";
    ctx.fillRect(homeX + homeW + 3, sidewalkY - 7, 2, 7);
    ctx.fillStyle = "#e85454";
    ctx.fillRect(homeX + homeW + 2, sidewalkY - 11, 5, 4);

    // Right: OFFICE (modern pixel office building)
    const offX = 258;
    const offW = 52;
    const offH = Math.min(54, sidewalkY - 12);
    const offTop = sidewalkY - offH;
    // Building body
    ctx.fillStyle = "#26395e";
    ctx.fillRect(offX, offTop, offW, offH);
    ctx.fillStyle = "#3b568a";
    ctx.fillRect(offX, offTop, 3, offH);
    ctx.fillRect(offX, offTop, offW, 3);
    // Rooftop antenna & sign bar
    ctx.fillStyle = "#9cb0d9";
    ctx.fillRect(offX + 10, offTop - 8, 2, 8);
    ctx.fillStyle = "#ff6262";
    if (Math.floor(stageTime * 2) % 2 === 0) {
      ctx.fillRect(offX + 10, offTop - 9, 2, 2);
    }
    ctx.fillStyle = "#121c3a";
    ctx.fillRect(offX + 16, offTop - 7, 26, 7);
    ctx.fillStyle = "#52b8ff";
    ctx.fillRect(offX + 18, offTop - 5, 22, 3);
    // Office window grid
    for (let wy = offTop + 7; wy < sidewalkY - 16; wy += 9) {
      for (let wx = offX + 6; wx < offX + offW - 8; wx += 10) {
        const warm = (wx + wy) % 3 !== 0;
        ctx.fillStyle = warm ? "#f7e27c" : "#82ccff";
        ctx.fillRect(wx, wy, 6, 5);
      }
    }
    // Office glass entrance & canopy
    ctx.fillStyle = "#111930";
    ctx.fillRect(offX + 14, sidewalkY - 13, 24, 13);
    ctx.fillStyle = "#6cc8ff";
    ctx.fillRect(offX + 16, sidewalkY - 11, 9, 11);
    ctx.fillRect(offX + 27, sidewalkY - 11, 9, 11);
    ctx.fillStyle = "#f7d046";
    ctx.fillRect(offX + 12, sidewalkY - 14, 28, 2);

    // Idea lightbulb popping above OFFICE when arrived (or subtle idle pulse)
    if (ideaTimer > 0 || hero.x >= 218) {
      const floatY = Math.round(Math.sin(stageTime * 6) * 2);
      drawSprite(ctx, IDEA_BULB, IDEA_BULB_PALETTE, offX - 2, offTop - 10 + floatY, 1);
    }

    // Commuting Hero on Crossbike
    ctx.fillStyle = "rgba(5, 8, 18, 0.5)";
    const shadowW = Math.max(8, 18 - Math.floor(hero.y / 6));
    ctx.fillRect(Math.round(hero.x + (20 - shadowW) / 2), roadTop + 9, shadowW, 2);

    const bikeSprite =
      hero.y > 2
        ? BIKE_HERO_JUMP
        : hero.walking && Math.floor(hero.walkPhase) % 2 === 1
          ? BIKE_HERO_B
          : BIKE_HERO_A;
    drawSprite(
      ctx,
      bikeSprite,
      BIKE_PALETTE,
      hero.x,
      roadTop - 8 - hero.y,
      1,
      hero.facing < 0
    );
  }

  function drawDungeonScene(ctx) {
    const groundY = stageH - 18;

    // Stone brick dungeon background
    ctx.fillStyle = "#101428";
    ctx.fillRect(0, 0, STAGE_W, groundY);
    ctx.fillStyle = "#19203d";
    for (let y = 4; y < groundY; y += 10) {
      const offset = (y / 10) % 2 === 0 ? 0 : 10;
      for (let x = -offset; x < STAGE_W; x += 20) {
        ctx.fillRect(x + 1, y + 1, 18, 8);
      }
    }

    // Dungeon floor tiles
    ctx.fillStyle = "#242c4d";
    ctx.fillRect(0, groundY, STAGE_W, stageH - groundY);
    ctx.fillStyle = "#141930";
    for (let x = 0; x < STAGE_W; x += 16) {
      ctx.fillRect(x, groundY, 1, stageH - groundY);
    }

    // Wall torches
    const flicker = Math.floor(stageTime * 8) % 2;
    for (const tx of [54, 264]) {
      ctx.fillStyle = "rgba(255, 148, 66, 0.16)";
      ctx.fillRect(tx - 14, 22, 30, 30);
      ctx.fillStyle = "#7a4e2c";
      ctx.fillRect(tx, 38, 3, 12);
      ctx.fillStyle = "#ff5b36";
      ctx.fillRect(tx - 2, 31 - flicker, 7, 7);
      ctx.fillStyle = "#f7d046";
      ctx.fillRect(tx, 33 - flicker, 3, 4);
    }

    // Hero
    const heroSprite =
      hero.y > 2
        ? HERO_JUMP
        : hero.walking && Math.floor(hero.walkPhase) % 2 === 1
          ? HERO_WALK
          : HERO_IDLE;
    drawSprite(ctx, heroSprite, HERO_PALETTE, hero.x, groundY - 15 - hero.y, 1, hero.facing < 0);

    // 404 Slime Monster
    const hop = Math.max(0, Math.sin(slime.hopPhase)) * 7;
    const slimeSprite = hop > 2 ? SLIME_A : SLIME_B;
    const blinkHide = slime.hitTimer > 0 && Math.floor(slime.hitTimer * 24) % 2 === 0;
    if (!blinkHide) {
      ctx.fillStyle = "rgba(5, 8, 18, 0.5)";
      ctx.fillRect(slime.x + 2, groundY + 1, 12, 2);
      drawSprite(ctx, slimeSprite, SLIME_PALETTE, slime.x, groundY - 11 - hop, 1);
    }
  }

  function renderStage() {
    if (!stageCtx) return;
    stageCtx.clearRect(0, 0, STAGE_W, stageH);
    if (pageKind === "404") {
      drawDungeonScene(stageCtx);
    } else {
      drawCommuteScene(stageCtx);
    }
  }

  function loop(now) {
    if (!isGraphic || document.hidden || reducedMotionQuery.matches) {
      rafId = null;
      return;
    }
    const dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 0.016;
    lastTime = now;
    updateStage(dt);
    renderStage();
    rafId = window.requestAnimationFrame(loop);
  }

  function startLoop() {
    renderStage();
    if (reducedMotionQuery.matches || rafId !== null) return;
    lastTime = 0;
    rafId = window.requestAnimationFrame(loop);
  }

  function stopLoop() {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  /* ------------------------------------------------------------------------
     Shared UI Builders
     ------------------------------------------------------------------------ */

  function buildTopBar(titleText, showTopLink) {
    const bar = document.createElement("header");
    bar.className = "rpg-win rpg-topbar";

    const brand = document.createElement("div");
    brand.className = "rpg-brand";

    const title = document.createElement("p");
    title.className = "rpg-brand-title";
    title.textContent = titleText;

    const hint = document.createElement("span");
    hint.className = "rpg-brand-hint";
    hint.textContent = "[↑↓] MENU  [ENTER] IN  [ESC] BACK  [←→] RIDE  [SPACE] JUMP";
    brand.append(title, hint);

    const controls = document.createElement("div");
    controls.className = "rpg-controls";

    if (showTopLink) {
      const topLink = document.createElement("a");
      topLink.className = "rpg-btn";
      topLink.href = "/";
      topLink.textContent = "◀ TOP";
      controls.append(topLink);
    }

    const seBtn = document.createElement("button");
    seBtn.type = "button";
    seBtn.className = "rpg-btn";
    seBtn.setAttribute("data-rpg-se", "");
    seBtn.setAttribute("aria-pressed", String(seEnabled));
    seBtn.textContent = seEnabled ? "SE: ON" : "SE: OFF";
    seBtn.addEventListener("click", () => {
      seEnabled = !seEnabled;
      seBtn.setAttribute("aria-pressed", String(seEnabled));
      seBtn.textContent = seEnabled ? "SE: ON" : "SE: OFF";
      seBtn.classList.toggle("rpg-btn--active", seEnabled);
      if (seEnabled) {
        playSfx("powerup");
        setMessage("8bit こうかおん を ON にした！");
      } else {
        setMessage("こうかおん を OFF にした。");
      }
    });

    const exitBtn = document.createElement("button");
    exitBtn.type = "button";
    exitBtn.className = "rpg-btn rpg-btn--gold";
    exitBtn.setAttribute("data-rpg-exit", "");
    exitBtn.setAttribute("aria-label", "元のページに戻る");
    exitBtn.textContent = "END";
    exitBtn.addEventListener("click", (event) => {
      playSfx("cancel");
      setMode(false, { animate: event.detail !== 0 });
    });

    controls.append(seBtn, exitBtn);
    bar.append(brand, controls);
    return bar;
  }

  function buildStageWindow(compact, placeLabel) {
    stageH = compact ? 88 : 112;
    const win = document.createElement("section");
    win.className = "rpg-win rpg-stage-win";
    win.setAttribute("aria-label", "ドット絵フィールド");

    const wrap = document.createElement("div");
    wrap.className = "rpg-stage-wrap";

    stageCanvas = document.createElement("canvas");
    stageCanvas.width = STAGE_W;
    stageCanvas.height = stageH;
    stageCanvas.className = compact
      ? "rpg-stage-canvas rpg-stage-canvas--compact"
      : "rpg-stage-canvas";
    stageCtx = stageCanvas.getContext("2d");

    stageCanvas.addEventListener("click", (event) => {
      const rect = stageCanvas.getBoundingClientRect();
      const clickX = ((event.clientX - rect.left) / rect.width) * STAGE_W;
      const clickY = ((event.clientY - rect.top) / rect.height) * stageH;

      if (pageKind === "404") {
        hero.targetX = Math.min(185, Math.max(24, clickX - 8));
        triggerJump();
        if (Math.abs(clickX - slime.x) < 28) {
          slime.hitTimer = 0.5;
          setMessage("404 スライム を つついた！ ぷるぷる している……");
        } else {
          setMessage("ダンジョン の おく を さぐっている……");
        }
        return;
      }

      const hitHero =
        Math.abs(clickX - (hero.x + 10)) < 16 && clickY >= stageH - 36;
      if (hitHero) {
        triggerJump();
        setMessage("クロスバイク で ぴょんっと バニーホップ した！");
      } else if (clickX >= 246) {
        goToDestination("office", true);
      } else if (clickX <= 62) {
        goToDestination("home", true);
      } else {
        hero.targetX = clickX - 10;
        playSfx("cursor");
        setMessage("クロスバイク で かぜ を きって はしっている……！");
      }
    });

    const hud = document.createElement("div");
    hud.className = "rpg-stage-hud";
    if (pageKind === "404") {
      commuteToggleBtn = null;
      hud.innerHTML = `<span class="rpg-stage-tag rpg-stage-tag--gold">${placeLabel}</span><span class="rpg-stage-tag">16-BIT DUNGEON</span>`;
    } else {
      commuteToggleBtn = document.createElement("button");
      commuteToggleBtn.type = "button";
      commuteToggleBtn.className = "rpg-stage-tag rpg-stage-toggle";
      commuteToggleBtn.setAttribute("data-commute-toggle", "");
      commuteToggleBtn.addEventListener("click", (event) => {
        event.stopPropagation();
        goToDestination(commuteDestination === "office" ? "home" : "office", true);
      });
      hud.append(commuteToggleBtn);
    }

    wrap.append(stageCanvas, hud);

    const footer = document.createElement("div");
    footer.className = "rpg-stage-footer";
    footer.innerHTML =
      pageKind === "404"
        ? "<span>フィールドをクリックで移動・ジャンプ</span><span>ENCOUNTER: 404 SLIME</span>"
        : "<span>フィールドをクリック</span><span>CLICK / SPACE TO JUMP</span>";

    win.append(wrap, footer);
    seedStage();
    return win;
  }

  function buildMessageWindow(initialMessage) {
    const win = document.createElement("section");
    win.className = "rpg-win rpg-msg-win";
    win.setAttribute("aria-live", "polite");

    const label = document.createElement("span");
    label.className = "rpg-win-label";
    label.textContent = "MESSAGE";

    msgEl = document.createElement("p");
    msgEl.className = "rpg-msg-text";

    const caret = document.createElement("span");
    caret.className = "rpg-msg-caret";
    caret.setAttribute("aria-hidden", "true");
    caret.textContent = "▼";

    win.append(label, msgEl, caret);
    setMessage(initialMessage, true);
    return win;
  }

  /* ------------------------------------------------------------------------
     Page 1: TOP (RPG Command Menu + Status / Quest Log / Portals)
     ------------------------------------------------------------------------ */

  function buildHomeView(data) {
    const shell = document.createElement("div");
    shell.className = "rpg-shell";
    const level = calcCareerLevel(data.careers);

    shell.append(buildTopBar("★ YANSKUN QUEST", false));
    shell.append(buildStageWindow(false, "COMMUTE // TOKYO"));

    const grid = document.createElement("div");
    grid.className = "rpg-grid";

    // Left: Command Window
    const cmdWin = document.createElement("nav");
    cmdWin.className = "rpg-win rpg-command-win";
    cmdWin.setAttribute("aria-label", "RPG コマンドメニュー");

    const cmdLabel = document.createElement("span");
    cmdLabel.className = "rpg-win-label";
    cmdLabel.textContent = "COMMAND";
    cmdWin.append(cmdLabel);

    const commands = [
      { id: "status", label: "STATUS" },
      { id: "quests", label: "QUEST LOG" },
      { id: "portals", label: "PORTALS" },
      { id: "about", label: "ABOUT" },
      { id: "end", label: "END" },
    ];

    const cmdList = document.createElement("ul");
    cmdList.className = "rpg-cmd-list";
    cmdList.setAttribute("role", "tablist");

    // Right: Main Display Window
    const mainWin = document.createElement("section");
    mainWin.className = "rpg-win rpg-main-win";

    const mainLabel = document.createElement("span");
    mainLabel.className = "rpg-win-label";
    mainLabel.textContent = "STATUS";

    const heroRow = document.createElement("div");
    heroRow.className = "rpg-hero-row";

    const portraitBox = document.createElement("div");
    portraitBox.className = "rpg-portrait-box";
    portraitBox.append(createPortraitCanvas());

    const heroMeta = document.createElement("div");
    heroMeta.className = "rpg-hero-meta";
    heroMeta.innerHTML = [
      `<div class="rpg-hero-title-line"><h1 class="rpg-hero-name">${data.h1.toUpperCase()}</h1><span class="rpg-hero-lv">LV.${String(level).padStart(2, "0")}</span></div>`,
      `<p class="rpg-hero-class">CLASS: ${data.subtitle}</p>`,
      '<div class="rpg-bars">',
      '  <div class="rpg-bar-item"><div class="rpg-bar-head"><span>HP (TEAM)</span><span>999/999</span></div><div class="rpg-bar-track"><div class="rpg-bar-fill" style="width:96%"></div></div></div>',
      '  <div class="rpg-bar-item"><div class="rpg-bar-head"><span>MP (CRAFT)</span><span>880/999</span></div><div class="rpg-bar-track"><div class="rpg-bar-fill rpg-bar-fill--blue" style="width:88%"></div></div></div>',
      "</div>",
    ].join("");
    heroRow.append(portraitBox, heroMeta);

    const panelBody = document.createElement("div");
    mainWin.append(mainLabel, heroRow, panelBody);

    const questMessages = {
      "WED株式会社": "WED株式会社 で EM として プロダクトづくり や チームづくり を おぼえた！",
      "シアトルコンサルティング株式会社":
        "シアトルコンサルティング株式会社 で フロントエンド を おぼえた！",
    };

    const portalFlavors = {
      GitHub: "コードと おたから の ぶきこ",
      X: "ひびの つぶやき ギルド",
      Zenn: "ぎじゅつ の まどうしょ",
      Qiita: "ぼうけん の きろくメモ",
    };

    function renderHomePanel(cmdId) {
      panelBody.innerHTML = "";
      if (cmdId === "status") {
        mainLabel.textContent = "STATUS";
        const bioBox = document.createElement("div");
        bioBox.className = "rpg-bio-box";
        const p = document.createElement("p");
        p.textContent = data.bio;
        bioBox.append(p);

        const chipTitle = document.createElement("p");
        chipTitle.className = "rpg-chip-heading";
        chipTitle.textContent = "KEY ITEMS // だいじなもの";

        const chips = document.createElement("div");
        chips.className = "rpg-item-chips";
        const items = [
          { icon: "bike", label: "クロスバイク", msg: "クロスバイク！ 風をきって はしるのが すきだ。" },
          { icon: "camp", label: "ソロキャンプ", msg: "ソロキャンプ！ たきび を ながめる じかん が さいこう。" },
          { icon: "game", label: "ゲーム", msg: "スプラトゥーン や ポケモン など、あそびごころ を わすれない！" },
          { icon: "sake", label: "美味い酒", msg: "おいしい おさけ で HP が ぜんかいふく する！" },
        ];
        for (const it of items) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "rpg-chip";
          btn.style.cursor = "pointer";
          btn.append(createMiniIconCanvas(it.icon), document.createTextNode(it.label));
          btn.addEventListener("click", () => {
            playSfx("select");
            setMessage(it.msg);
          });
          chips.append(btn);
        }
        panelBody.append(bioBox, chipTitle, chips);
      } else if (cmdId === "quests") {
        mainLabel.textContent = "QUEST LOG";
        const list = document.createElement("ul");
        list.className = "rpg-quest-list";
        data.careers.forEach((c, idx) => {
          const li = document.createElement("li");
          const card = document.createElement("button");
          card.type = "button";
          card.className = `rpg-quest-card${idx === selectedQuestIndex ? " is-selected" : ""}`;
          const active = idx === 0;
          card.innerHTML = [
            `<div class="rpg-quest-top"><span class="rpg-quest-badge ${active ? "rpg-quest-badge--active" : "rpg-quest-badge--clear"}">${active ? "ACTIVE QUEST" : "QUEST CLEAR"}</span><span class="rpg-quest-period">${c.period}</span></div>`,
            `<p class="rpg-quest-company">${c.company}</p>`,
            `<p class="rpg-quest-role">${c.role}</p>`,
          ].join("");
          card.addEventListener("click", () => {
            selectedQuestIndex = idx;
            playSfx("select");
            for (const el of list.querySelectorAll(".rpg-quest-card")) {
              el.classList.toggle("is-selected", el === card);
            }
            setMessage(
              active
                ? `${c.company} で げんざい ぼうけんちゅう！ (${c.role})`
                : questMessages[c.company] || `${c.company} (${c.period}) の クエスト を クリアした！`
            );
          });
          li.append(card);
          list.append(li);
        });
        panelBody.append(list);
      } else if (cmdId === "portals") {
        mainLabel.textContent = "PORTALS";
        const gridEl = document.createElement("div");
        gridEl.className = "rpg-portal-grid";
        for (const link of data.links) {
          const a = document.createElement("a");
          a.className = "rpg-portal-card";
          a.href = link.href;
          a.target = "_blank";
          a.rel = "noopener noreferrer";
          a.innerHTML = `<span class="rpg-portal-name">▶ ${link.label}</span><span class="rpg-portal-desc">${portalFlavors[link.label] || "そとの せかい へ ワープ"}</span>`;
          a.addEventListener("mouseenter", () => playSfx("cursor"));
          gridEl.append(a);
        }
        panelBody.append(gridEl);
      } else if (cmdId === "about") {
        mainLabel.textContent = "ABOUT";
        const bioBox = document.createElement("div");
        bioBox.className = "rpg-bio-box";
        bioBox.innerHTML = [
          "<p>東京都在住のソフトウェアエンジニア。現在は株式会社Finswer にて FinTech 領域のプロダクト開発に携わっています。</p>",
          "<p>「つくったものが事業の価値になること」に面白さを感じており、使う人の体験から逆算するプロダクト開発と、Engineering Manager の経験を活かした「楽しい開発チーム」づくりが好きです。</p>",
          "<p>リモートの良さも大切にしつつ、個人的には出社推奨派。雑談や非言語コミュニケーションのなかで偶発的に生まれるアイデアを愛しています。</p>",
          "<p>得意領域: TypeScript / JavaScript / Go / Ruby、AI 協働開発、GitHub Projects 運用、採用・1on1・オンボーディング。</p>",
        ].join("");
        panelBody.append(bioBox);
      } else if (cmdId === "end") {
        mainLabel.textContent = "END";
        const bioBox = document.createElement("div");
        bioBox.className = "rpg-bio-box";
        bioBox.innerHTML =
          "<p>レトロ RPG モード を おわって、もとの ページ に もどります。</p>";
        const backBtn = document.createElement("button");
        backBtn.type = "button";
        backBtn.className = "rpg-btn rpg-btn--gold";
        backBtn.textContent = "▶ おわる (ENTER)";
        backBtn.addEventListener("click", (event) => {
          playSfx("cancel");
          setMode(false, { animate: event.detail !== 0 });
        });
        panelBody.append(bioBox, backBtn);
      }
    }

    let focusPane = "command"; // "command" | "panel"
    let panelFocusIndex = 0;

    function getPanelFocusables() {
      return Array.from(
        panelBody.querySelectorAll(".rpg-chip, .rpg-quest-card, .rpg-portal-card")
      );
    }

    function syncPaneClasses() {
      const inPanel = focusPane === "panel";
      mainWin.classList.toggle("is-pane-focused", inPanel);
      cmdWin.classList.toggle("is-pane-dimmed", inPanel);
    }

    function focusPanelItem(index) {
      const items = getPanelFocusables();
      if (!items.length) return false;
      panelFocusIndex = (index + items.length) % items.length;
      focusPane = "panel";
      syncPaneClasses();
      const target = items[panelFocusIndex];
      target.focus();

      const currentId = commands[currentCommandIndex].id;
      if (currentId === "quests") {
        selectedQuestIndex = panelFocusIndex;
        items.forEach((el, i) => el.classList.toggle("is-selected", i === panelFocusIndex));
      }
      return true;
    }

    function returnToCommand(playSound = true) {
      focusPane = "command";
      syncPaneClasses();
      if (playSound) playSfx("cancel");
      cmdButtons[currentCommandIndex].el.focus();
      setMessage("コマンド を えらんでね。 [ENTER] で なかへ、[ESC] で おわる。");
    }

    panelBody.addEventListener("focusin", (event) => {
      const items = getPanelFocusables();
      const idx = items.indexOf(event.target);
      if (idx !== -1) {
        focusPane = "panel";
        panelFocusIndex = idx;
        syncPaneClasses();
      }
    });

    const cmdButtons = [];
    commands.forEach((cmd, idx) => {
      const li = document.createElement("li");
      const el = document.createElement("button");
      el.type = "button";
      el.className = "rpg-cmd-btn";
      el.setAttribute("role", "tab");
      el.setAttribute("aria-selected", String(idx === currentCommandIndex));
      el.innerHTML = `<span class="rpg-cmd-cursor" aria-hidden="true">▶</span><span>${cmd.label}</span>`;

      el.addEventListener("click", (event) => {
        if (cmd.id === "end") {
          playSfx("cancel");
          setMode(false, { animate: event.detail !== 0 });
          return;
        }
        currentCommandIndex = idx;
        focusPane = "command";
        syncPaneClasses();
        updateCommandSelection(true);
      });

      cmdButtons.push({ el, cmd });
      li.append(el);
      cmdList.append(li);
    });

    function updateCommandSelection(playSound) {
      cmdButtons.forEach(({ el }, i) => {
        el.setAttribute("aria-selected", String(i === currentCommandIndex));
      });
      const current = commands[currentCommandIndex];
      if (playSound) playSfx("select");
      if (current.id === "status") {
        renderHomePanel("status");
        setMessage("yanskun の ステータス。[ENTER] で だいじなもの を えらべるぞ！");
      } else if (current.id === "quests") {
        renderHomePanel("quests");
        setMessage("これまでの ぼうけん（Career）。[ENTER] で クエスト に フォーカス！");
      } else if (current.id === "portals") {
        renderHomePanel("portals");
        setMessage("そとの せかい への ワープ先。[ENTER] で リンク を えらべるぞ！");
      } else if (current.id === "about") {
        renderHomePanel("about");
        setMessage("yanskun の しょうさい プロフィール を ひらいた。");
      } else if (current.id === "end") {
        renderHomePanel("end");
        setMessage("RPG モード を おわって もとのページ に もどる？ [ENTER] または [ESC] で もどれるぞ！");
      }
    }

    cmdWin.append(cmdList);
    grid.append(cmdWin, mainWin);
    shell.append(grid);
    shell.append(
      buildMessageWindow("ドット絵 RPG モード へ ようこそ！ [↑↓] で コマンド、[ENTER] で となりのペイン へ！")
    );

    renderHomePanel("status");
    syncPaneClasses();

    shell.dataset.rpgKeyboardScope = "home";
    shell._isPanelFocused = () => focusPane === "panel";
    shell._handleEscape = () => {
      if (focusPane === "panel") {
        returnToCommand(true);
        return true;
      }
      return false;
    };
    shell._handleEnter = () => {
      if (focusPane !== "command") return false;
      const current = commands[currentCommandIndex];
      if (current.id === "end") {
        playSfx("cancel");
        setMode(false, { animate: false });
        return true;
      }
      const items = getPanelFocusables();
      if (items.length > 0) {
        playSfx("select");
        focusPanelItem(current.id === "quests" ? selectedQuestIndex : 0);
        setMessage(
          current.id === "status"
            ? "だいじなもの を えらぼう！ [←→] で いどう、[ENTER] で しらべる、[ESC] で もどる。"
            : current.id === "quests"
              ? "クエスト を えらぼう！ [↑↓] で いどう、[ENTER] で くわしく、[ESC] で もどる。"
              : "ワープさき を えらぼう！ 矢印キー で いどう、[ENTER] で ひらく、[ESC] で もどる。"
        );
        return true;
      }
      return false;
    };
    shell._handleNav = (direction) => {
      if (focusPane === "panel") {
        const items = getPanelFocusables();
        if (!items.length) return false;
        const currentId = commands[currentCommandIndex].id;
        let nextIndex = panelFocusIndex;
        if (currentId === "portals") {
          if (direction === "left") nextIndex = panelFocusIndex - 1;
          else if (direction === "right") nextIndex = panelFocusIndex + 1;
          else if (direction === "up") nextIndex = panelFocusIndex - 2;
          else if (direction === "down") nextIndex = panelFocusIndex + 2;
        } else {
          const delta = direction === "down" || direction === "right" ? 1 : -1;
          nextIndex = panelFocusIndex + delta;
        }
        playSfx("cursor");
        focusPanelItem(nextIndex);
        return true;
      }

      if (direction === "up" || direction === "down") {
        const delta = direction === "down" ? 1 : -1;
        currentCommandIndex = (currentCommandIndex + delta + commands.length) % commands.length;
        playSfx("cursor");
        updateCommandSelection(false);
        cmdButtons[currentCommandIndex].el.focus();
        return true;
      }
      return false;
    };
    shell._resetSelection = () => {
      currentCommandIndex = 0;
      focusPane = "command";
      panelFocusIndex = 0;
      syncPaneClasses();
      cmdButtons.forEach(({ el }, i) => {
        el.setAttribute("aria-selected", String(i === 0));
      });
      renderHomePanel("status");
      setMessage(
        "ドット絵 RPG モード へ ようこそ！ [↑↓] で コマンド、[ENTER] で となりのペイン へ！",
        true
      );
    };

    return shell;
  }

  /* ------------------------------------------------------------------------
     Page 2: ABOUT (Adventure Log / Multi-Tab RPG Character Sheet)
     ------------------------------------------------------------------------ */

  function buildAboutView(data) {
    const shell = document.createElement("div");
    shell.className = "rpg-shell";
    const level = calcCareerLevel(data.careers);

    shell.append(buildTopBar("★ ADVENTURE LOG", true));
    shell.append(buildStageWindow(true, "COMMUTE // ABOUT"));

    const tabs = [
      { id: "profile", label: "PROFILE" },
      { id: "work", label: "HOW I WORK" },
      { id: "likes", label: "LIKES" },
      { id: "equip", label: "EQUIP" },
      { id: "chronicle", label: "CHRONICLE" },
    ];

    const tabBar = document.createElement("nav");
    tabBar.className = "rpg-win rpg-tab-bar";
    tabBar.setAttribute("aria-label", "ぼうけんのしょ タブ");

    const mainWin = document.createElement("section");
    mainWin.className = "rpg-win rpg-main-win";

    const mainLabel = document.createElement("span");
    mainLabel.className = "rpg-win-label";
    mainLabel.textContent = "PROFILE";

    const panelBody = document.createElement("div");
    mainWin.append(mainLabel, panelBody);

    function renderAboutTab(tabId) {
      panelBody.innerHTML = "";
      mainLabel.textContent = tabs.find((t) => t.id === tabId)?.label || "PROFILE";

      if (tabId === "profile") {
        const heroRow = document.createElement("div");
        heroRow.className = "rpg-hero-row";
        const portrait = document.createElement("div");
        portrait.className = "rpg-portrait-box";
        portrait.append(createPortraitCanvas());
        const meta = document.createElement("div");
        meta.className = "rpg-hero-meta";
        meta.innerHTML = [
          `<div class="rpg-hero-title-line"><h1 class="rpg-hero-name">YANSKUN</h1><span class="rpg-hero-lv">LV.${String(level).padStart(2, "0")}</span></div>`,
          `<p class="rpg-hero-class">CLASS: Software Engineer / Ex-EM (TOKYO)</p>`,
        ].join("");
        heroRow.append(portrait, meta);

        const bioBox = document.createElement("div");
        bioBox.className = "rpg-bio-box";
        for (const text of data.leadParagraphs) {
          const p = document.createElement("p");
          p.textContent = text;
          bioBox.append(p);
        }
        panelBody.append(heroRow, bioBox);
      } else if (tabId === "work") {
        const items = data.sections["How I Work"]?.items || [];
        const wrap = document.createElement("div");
        wrap.className = "rpg-skill-grid";
        items.forEach((it, idx) => {
          const card = document.createElement("article");
          card.className = "rpg-skill-card";
          card.innerHTML = `<h2 class="rpg-skill-title">★ SKILL 0${idx + 1} : ${it.title}</h2><p class="rpg-skill-body">${it.html}</p>`;
          wrap.append(card);
        });
        panelBody.append(wrap);
      } else if (tabId === "likes") {
        const items = data.sections["Likes"]?.items || [];
        const wrap = document.createElement("div");
        wrap.className = "rpg-skill-grid";
        items.forEach((it) => {
          const card = document.createElement("article");
          card.className = "rpg-skill-card";
          card.innerHTML = `<h2 class="rpg-skill-title">◆ ${it.title}</h2><p class="rpg-skill-body">${it.html}</p>`;
          for (const a of card.querySelectorAll('a[href^="http"]')) {
            a.target = "_blank";
            a.rel = "noopener noreferrer";
          }
          wrap.append(card);
        });
        panelBody.append(wrap);
      } else if (tabId === "equip") {
        const stacks = data.sections["Tech & Workflow"]?.stacks || [];
        const wrap = document.createElement("div");
        wrap.className = "rpg-equip-list";
        stacks.forEach((st, idx) => {
          const row = document.createElement("div");
          row.className = "rpg-equip-row";
          const slotLabel = idx === 0 ? `WEAPONS // ${st.slot}` : `PARTY SKILLS // ${st.slot}`;
          const tags = st.values
            .map((v) => `<span class="rpg-equip-tag">${v}</span>`)
            .join("");
          row.innerHTML = `<span class="rpg-equip-slot">${slotLabel}</span><div class="rpg-equip-tags">${tags}</div>`;
          wrap.append(row);
        });
        panelBody.append(wrap);
      } else if (tabId === "chronicle") {
        const list = document.createElement("ul");
        list.className = "rpg-quest-list";
        data.careers.forEach((c, idx) => {
          const li = document.createElement("li");
          const card = document.createElement("div");
          card.className = `rpg-quest-card${idx === selectedQuestIndex ? " is-selected" : ""}`;
          const active = idx === 0;
          const bulletsHtml = c.bullets.length
            ? `<ul class="rpg-quest-bullets">${c.bullets.map((b) => `<li>${b}</li>`).join("")}</ul>`
            : "";
          card.innerHTML = [
            `<div class="rpg-quest-top"><span class="rpg-quest-badge ${active ? "rpg-quest-badge--active" : "rpg-quest-badge--clear"}">CHAPTER 0${data.careers.length - idx}</span><span class="rpg-quest-period">${c.period}</span></div>`,
            `<p class="rpg-quest-company">${c.company}</p>`,
            `<p class="rpg-quest-role">${c.role}</p>`,
            c.desc ? `<p class="rpg-quest-desc">${c.desc}</p>` : "",
            bulletsHtml,
          ].join("");
          card.addEventListener("click", () => {
            selectedQuestIndex = idx;
            playSfx("cursor");
            renderAboutTab("chronicle");
            setMessage(`${c.company} での ぼうけんの きろく を よんでいる。`);
          });
          li.append(card);
          list.append(li);
        });
        panelBody.append(list);
      }
    }

    const tabButtons = [];
    tabs.forEach((tab, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "rpg-tab-btn";
      btn.setAttribute("aria-selected", String(idx === currentTabIndex));
      btn.textContent = tab.label;
      btn.addEventListener("click", () => {
        currentTabIndex = idx;
        selectTab(true);
      });
      tabButtons.push(btn);
      tabBar.append(btn);
    });

    function selectTab(playSound) {
      tabButtons.forEach((b, i) => b.setAttribute("aria-selected", String(i === currentTabIndex)));
      const tab = tabs[currentTabIndex];
      if (playSound) playSfx("select");
      renderAboutTab(tab.id);
      setMessage(`ぼうけんのしょ 「${tab.label}」 の ページ を ひらいた。`);
    }

    shell.append(tabBar, mainWin);
    shell.append(
      buildMessageWindow("ぼうけんのしょ を ひらいた！ 上のタブで ページ を きりかえられるぞ。")
    );

    renderAboutTab(tabs[currentTabIndex].id);

    shell._handleNav = (direction) => {
      if (direction !== "up" && direction !== "down") return false;
      const delta = direction === "down" ? 1 : -1;
      currentTabIndex = (currentTabIndex + delta + tabs.length) % tabs.length;
      playSfx("cursor");
      selectTab(false);
      tabButtons[currentTabIndex].focus();
      return true;
    };

    return shell;
  }

  /* ------------------------------------------------------------------------
     Page 3: 404 (Lost Dungeon Encounter Screen)
     ------------------------------------------------------------------------ */

  function build404View() {
    const shell = document.createElement("div");
    shell.className = "rpg-shell";

    shell.append(buildTopBar("★ LOST DUNGEON", true));
    shell.append(buildStageWindow(false, "FLOOR B404 // DEAD END"));

    const battle = document.createElement("div");
    battle.className = "rpg-battle-grid";

    const infoWin = document.createElement("section");
    infoWin.className = "rpg-win rpg-main-win";
    infoWin.style.minHeight = "0";
    infoWin.innerHTML = [
      '<span class="rpg-win-label">ENCOUNTER</span>',
      '<h1 class="rpg-hero-name" style="margin:0 0 0.6rem;">404 NOT FOUND</h1>',
      '<div class="rpg-bio-box" style="margin:0;"><p>おっと！ おさがしの ページ は まぼろし だったようだ。かわりに 404 スライム が こちらを みている！</p></div>',
    ].join("");

    const cmdWin = document.createElement("section");
    cmdWin.className = "rpg-win rpg-command-win";
    const cmdLabel = document.createElement("span");
    cmdLabel.className = "rpg-win-label";
    cmdLabel.textContent = "ACTION";
    const actions = document.createElement("div");
    actions.className = "rpg-battle-actions";

    const runLink = document.createElement("a");
    runLink.className = "rpg-btn rpg-btn--gold";
    runLink.href = "/";
    runLink.textContent = "▶ TOP へ にげる";

    const fightBtn = document.createElement("button");
    fightBtn.type = "button";
    fightBtn.className = "rpg-btn";
    fightBtn.textContent = "▶ たたかう";
    fightBtn.addEventListener("click", () => {
      triggerJump();
      slime.hitTimer = 0.55;
      playSfx("select");
      setMessage("yanskun の ジャンプこうげき！ ……しかし 404 スライム は ニコニコ している！");
    });

    const inspectBtn = document.createElement("button");
    inspectBtn.type = "button";
    inspectBtn.className = "rpg-btn";
    inspectBtn.textContent = "▶ しらべる";
    inspectBtn.addEventListener("click", () => {
      playSfx("cursor");
      setMessage("URL が まちがっているか、すでに いどう した ページ の ようだ。TOP へ もどろう！");
    });

    const endBtn = document.createElement("button");
    endBtn.type = "button";
    endBtn.className = "rpg-btn";
    endBtn.setAttribute("aria-label", "元のページに戻る");
    endBtn.textContent = "▶ END";
    endBtn.addEventListener("click", (event) => {
      playSfx("cancel");
      setMode(false, { animate: event.detail !== 0 });
    });

    actions.append(runLink, fightBtn, inspectBtn, endBtn);
    cmdWin.append(cmdLabel, actions);

    battle.append(infoWin, cmdWin);
    shell.append(battle);
    shell.append(
      buildMessageWindow("404 スライム が あらわれた！ どうする？")
    );

    return shell;
  }

  /* ------------------------------------------------------------------------
     Mode Transition & Lifecycle
     ------------------------------------------------------------------------ */

  function playShutter(entering) {
    if (!transitionEl || !transitionEl.animate || reducedMotionQuery.matches) return;
    if (entering) {
      transitionEl.animate(
        [
          { opacity: 0.95, clipPath: "inset(0 0 0 0)" },
          { opacity: 0.85, clipPath: "inset(0 0 0 0)", offset: 0.35 },
          { opacity: 0, clipPath: "inset(50% 0 50% 0)" },
        ],
        { duration: 320, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }
      );
    } else {
      transitionEl.animate(
        [
          { opacity: 0.65, clipPath: "inset(50% 0 50% 0)" },
          { opacity: 0, clipPath: "inset(0 0 0 0)" },
        ],
        { duration: 180, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }
      );
    }
  }

  function initRpgView() {
    if (initialized) return;
    initialized = true;
    pageKind = detectPageKind();

    transitionEl = document.createElement("div");
    transitionEl.className = "rpg-transition";
    transitionEl.setAttribute("aria-hidden", "true");

    rpgRoot = document.createElement("div");
    rpgRoot.className = "rpg-root";

    const data = extractSiteData();
    const view =
      pageKind === "404"
        ? build404View()
        : pageKind === "about"
          ? buildAboutView(data)
          : buildHomeView(data);
    rpgRoot.append(view);

    document.body.append(rpgRoot, transitionEl);
  }

  function setMode(nextGraphic, { animate = true } = {}) {
    if (isGraphic === nextGraphic) return;
    isGraphic = nextGraphic;

    if (isGraphic) {
      ensurePixelFonts();
      initRpgView();
      const shell = rpgRoot?.firstElementChild;
      if (shell && typeof shell._resetSelection === "function") {
        shell._resetSelection();
      }
      root.dataset.mode = "graphic";
      originalToggle.setAttribute("aria-pressed", "true");
      if (animate) playShutter(true);
      startLoop();
      window.scrollTo({ top: 0 });
    } else {
      if (animate) playShutter(false);
      delete root.dataset.mode;
      originalToggle.setAttribute("aria-pressed", "false");
      stopLoop();
      window.clearInterval(typeTimer);
      keys.left = false;
      keys.right = false;
      originalToggle.focus();
    }
  }

  originalToggle.addEventListener("click", (event) => {
    const isKeyboard = event.detail === 0;
    setMode(!isGraphic, { animate: !isKeyboard });
  });

  window.addEventListener("keydown", (event) => {
    if (!isGraphic) return;
    const shell = rpgRoot?.firstElementChild;

    if (event.key === "Escape") {
      if (shell && typeof shell._handleEscape === "function" && shell._handleEscape()) {
        event.preventDefault();
        return;
      }
      playSfx("cancel");
      setMode(false, { animate: false });
      return;
    }

    const activeEl = document.activeElement;
    const activeTag = activeEl?.tagName;
    const isTyping = activeTag === "INPUT" || activeTag === "TEXTAREA";
    if (isTyping) return;

    const inTopbar = activeEl instanceof Element && !!activeEl.closest(".rpg-topbar");
    const isCmdFocus = activeEl instanceof Element && activeEl.classList.contains("rpg-cmd-btn");
    const isPanelFocused =
      shell && typeof shell._isPanelFocused === "function" && shell._isPanelFocused();

    if (event.key === "Enter" && !inTopbar && !isPanelFocused) {
      if (shell && typeof shell._handleEnter === "function" && shell._handleEnter()) {
        event.preventDefault();
        return;
      }
    }

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (shell && typeof shell._handleNav === "function") {
        const dir = event.key === "ArrowDown" ? "down" : "up";
        if (shell._handleNav(dir)) {
          event.preventDefault();
          return;
        }
      }
    }

    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      if (isPanelFocused && shell && typeof shell._handleNav === "function") {
        const dir = event.key === "ArrowRight" ? "right" : "left";
        if (shell._handleNav(dir)) {
          event.preventDefault();
          return;
        }
      }
      if (event.key === "ArrowLeft") keys.left = true;
      else keys.right = true;
      return;
    }

    if (event.key === "a" || event.key === "A") {
      keys.left = true;
    } else if (event.key === "d" || event.key === "D") {
      keys.right = true;
    } else if (event.key === " " && (isCmdFocus || (activeTag !== "BUTTON" && activeTag !== "A"))) {
      event.preventDefault();
      triggerJump();
    }
  });

  window.addEventListener("keyup", (event) => {
    if (event.key === "ArrowLeft" || event.key === "a" || event.key === "A") {
      keys.left = false;
    } else if (event.key === "ArrowRight" || event.key === "d" || event.key === "D") {
      keys.right = false;
    }
  });

  document.addEventListener("visibilitychange", () => {
    if (!isGraphic) return;
    if (document.hidden) {
      stopLoop();
    } else {
      startLoop();
    }
  });
})();
