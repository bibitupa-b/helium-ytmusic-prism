import {
  createGradientShimmerRenderer,
  getRandomWavePhase,
  IDLE_WAVE,
  isIntroComplete,
  triggerSpeedUpAnimation,
  updateSpeedUpAnimation,
} from "./vendor/prism/gradient-shimmer.ts";

const DEFAULT_RGB = "110, 134, 245";
const SAMPLE_SIZE = 20;
const PRISM_INTRO_DELAY_MS = 700;
// Cap WebGL Shimmer to ~24 FPS to cut GPU usage 3-6x while staying visually silky.
const TARGET_FRAME_MS = 1000 / 24;
const OBSERVER_THROTTLE_MS = 180;

function createShimmerController() {
  const reducedMotion = matchMedia(
    "(prefers-reduced-motion: reduce), (forced-colors: active)",
  );
  let active = null;
  let unavailable = false;

  function start({ intro = false } = {}) {
    if (unavailable || active || document.hidden || reducedMotion.matches || !document.body) {
      return;
    }

    const canvas = document.createElement("canvas");
    canvas.id = "helium-prism-shimmer";
    canvas.setAttribute("aria-hidden", "true");

    const gl = canvas.getContext("webgl2", {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "low-power",
      failIfMajorPerformanceCaveat: true,
    });

    if (!gl) {
      unavailable = true;
      return;
    }

    const loseContext = gl.getExtension("WEBGL_lose_context");
    document.body.prepend(canvas);

    const renderer = createGradientShimmerRenderer(canvas);

    if (!renderer) {
      canvas.remove();
      loseContext?.loseContext();
      unavailable = true;
      return;
    }

    let lastTime = performance.now();
    let lastRenderAt = 0;
    let wavePhase = getRandomWavePhase();
    let secondaryWavePhase = -wavePhase * 0.7;
    let introAnimation = intro ? { startedAt: lastTime - PRISM_INTRO_DELAY_MS } : null;
    let speedUpAnimation = null;
    let frame = 0;

    function draw(time = performance.now()) {
      const delta = Math.min((time - lastTime) / 1000, 0.1);
      lastTime = time;
      lastRenderAt = time;

      const speedUp = updateSpeedUpAnimation(time, speedUpAnimation);
      speedUpAnimation = speedUp.animation;

      wavePhase += IDLE_WAVE.speed * speedUp.multiplier * delta;
      secondaryWavePhase += IDLE_WAVE.secondarySpeed * speedUp.multiplier * delta;

      renderer.render({
        time,
        wavePhase,
        secondaryWavePhase,
        introStartedAt: introAnimation?.startedAt ?? null,
        shineProgress: speedUp.shineProgress,
      });

      if (isIntroComplete(time, introAnimation, renderer.getStripeCount())) {
        introAnimation = null;
      }
    }

    function tick(time) {
      frame = requestAnimationFrame(tick);

      if (!introAnimation && time - lastRenderAt < TARGET_FRAME_MS) {
        return;
      }

      draw(time);
    }

    let resizeQueued = false;

    function resize() {
      resizeQueued = false;
      renderer.resize();
      draw();
    }

    function onResize() {
      if (resizeQueued) {
        return;
      }

      resizeQueued = true;
      requestAnimationFrame(resize);
    }

    function stop() {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
      canvas.removeEventListener("webglcontextlost", onLost);
      renderer.dispose();
      canvas.remove();

      if (!gl.isContextLost()) {
        loseContext?.loseContext();
      }
    }

    function onLost() {
      stop();
      active = null;
    }

    resize();
    frame = requestAnimationFrame(tick);

    window.addEventListener("resize", onResize);
    canvas.addEventListener("webglcontextlost", onLost);

    active = {
      stop,
      pulse() {
        speedUpAnimation = triggerSpeedUpAnimation(performance.now(), speedUpAnimation);
      },
    };
  }

  function sync() {
    if (document.hidden || reducedMotion.matches) {
      active?.stop();
      active = null;
      return;
    }

    if (!active) {
      start({ intro: false });
    }
  }

  document.addEventListener("visibilitychange", sync);
  reducedMotion.addEventListener("change", sync);

  return {
    init() {
      start({ intro: true });
    },
    pulse() {
      active?.pulse();
    },
  };
}

function cleanBylineText(raw) {
  if (!raw) {
    return "";
  }

  // Strip view counts and like counts ("• 109 тыс. просмотров • Отметок..."), keeping artist.
  return raw
    .split("•")
    .map((part) => part.trim())
    .filter(
      (part) =>
        part &&
        !/просмотр|отметок|нравится|views|likes|plays/i.test(part),
    )
    .join(" · ");
}

function createNowPlayingFrame() {
  let headerEl = null;
  let badgeEl = null;
  let metaEl = null;
  let titleEl = null;
  let artistEl = null;

  function ensureMounted() {
    const mainPanel = document.querySelector("ytmusic-player-page #main-panel");
    const player = mainPanel?.querySelector("ytmusic-player");

    if (!mainPanel || !player) {
      return false;
    }

    if (!headerEl || !headerEl.isConnected) {
      headerEl = document.getElementById("prism-np-header");

      if (!headerEl) {
        headerEl = document.createElement("div");
        headerEl.id = "prism-np-header";

        const label = document.createElement("span");
        label.textContent = "┌──[ NOW PLAYING ]";

        badgeEl = document.createElement("span");
        badgeEl.className = "prism-np-badge";
        badgeEl.textContent = "[--]";

        headerEl.append(label, badgeEl);
      } else {
        badgeEl = headerEl.querySelector(".prism-np-badge");
      }

      player.before(headerEl);
    }

    if (!metaEl || !metaEl.isConnected) {
      metaEl = document.getElementById("prism-np-meta");

      if (!metaEl) {
        metaEl = document.createElement("div");
        metaEl.id = "prism-np-meta";

        titleEl = document.createElement("div");
        titleEl.id = "prism-np-title";

        artistEl = document.createElement("div");
        artistEl.id = "prism-np-artist";

        metaEl.append(titleEl, artistEl);
      } else {
        titleEl = metaEl.querySelector("#prism-np-title");
        artistEl = metaEl.querySelector("#prism-np-artist");
      }

      player.after(metaEl);
    }

    return true;
  }

  function update({ title, artist, playback }) {
    if (!ensureMounted()) {
      return;
    }

    if (titleEl && title && titleEl.textContent !== title) {
      titleEl.textContent = title;
    }

    if (artistEl && artistEl.textContent !== artist) {
      artistEl.textContent = artist;
    }

    if (badgeEl) {
      const nextBadge =
        playback === "playing" ? "[▶ PLAY]" : playback === "paused" ? "[II PAUSE]" : "[--]";

      if (badgeEl.textContent !== nextBadge) {
        badgeEl.textContent = nextBadge;
      }
    }
  }

  return { update };
}

function cleanMiniPlayerByline() {
  const host = document.querySelector(
    "ytmusic-miniplayer .ytmusicTrackInfoBylineItem > span",
  );

  if (!host) {
    return;
  }

  for (const node of host.childNodes) {
    if (node.nodeType === Node.TEXT_NODE && node.nodeValue) {
      if (/просмотр|отметок|нравится|views|likes|plays/i.test(node.nodeValue)) {
        const cleaned = cleanBylineText(node.nodeValue);
        const nextValue = cleaned ? ` · ${cleaned}` : "";

        if (node.nodeValue !== nextValue) {
          node.nodeValue = nextValue;
        }
      }
    }
  }
}

function readTrackInfo() {
  const miniTitle = document.querySelector("ytmusic-miniplayer .ytmusicTrackInfoTitle");
  const legacyTitle = document.querySelector("ytmusic-player-bar .title");
  const title = (miniTitle?.textContent || legacyTitle?.textContent || "").trim();

  const miniByline = document.querySelector("ytmusic-miniplayer .ytmusicTrackInfoBylineItem");
  const legacyByline = document.querySelector("ytmusic-player-bar .byline");
  const rawArtist = (miniByline?.textContent || legacyByline?.textContent || "").trim();
  const artist = cleanBylineText(rawArtist);

  return { title, artist };
}

function findCoverImage() {
  return (
    document.querySelector("ytmusic-miniplayer img.ytmusicTrackInfoThumbnail") ||
    document.querySelector("ytmusic-player-bar img.image")
  );
}

function initObservers(onTrackChange) {
  const canvas = document.createElement("canvas");
  canvas.width = SAMPLE_SIZE;
  canvas.height = SAMPLE_SIZE;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const nowPlaying = createNowPlayingFrame();

  let boundVideo = null;
  let unbindVideo = null;
  let lastSrc = "";
  let requestToken = 0;
  let syncTimer = 0;

  function setGlowRgb(rgb) {
    document.documentElement.style.setProperty("--prism-ambient-rgb", rgb || DEFAULT_RGB);
  }

  function syncPlayerOpenAttr() {
    const playerPage = document.querySelector("ytmusic-player-page");
    const isOpen =
      Boolean(playerPage) &&
      (playerPage.hasAttribute("player-page-open") ||
        playerPage.getAttribute("player-ui-state") === "PLAYER_PAGE_OPEN");

    if (isOpen) {
      document.documentElement.dataset.prismPlayerOpen = "true";
    } else {
      delete document.documentElement.dataset.prismPlayerOpen;
    }
  }

  function syncPlaybackState(video) {
    if (!video || !video.src) {
      delete document.documentElement.dataset.prismPlayback;
    } else {
      document.documentElement.dataset.prismPlayback = video.paused ? "paused" : "playing";
    }

    syncPlayerOpenAttr();
    const { title, artist } = readTrackInfo();
    nowPlaying.update({
      title,
      artist,
      playback: document.documentElement.dataset.prismPlayback || "",
    });
  }

  function bindVideo() {
    const video = document.querySelector("video");

    if (boundVideo && (!boundVideo.isConnected || boundVideo !== video)) {
      unbindVideo?.();
      boundVideo = null;
      unbindVideo = null;
    }

    if (!video || video === boundVideo) {
      return;
    }

    boundVideo = video;
    const update = () => syncPlaybackState(video);
    video.addEventListener("play", update);
    video.addEventListener("pause", update);
    video.addEventListener("ended", update);
    video.addEventListener("loadeddata", update);
    unbindVideo = () => {
      video.removeEventListener("play", update);
      video.removeEventListener("pause", update);
      video.removeEventListener("ended", update);
      video.removeEventListener("loadeddata", update);
    };
    update();
  }

  function extractFromImage(image) {
    if (!ctx || !image.naturalWidth || !image.naturalHeight) {
      return DEFAULT_RGB;
    }

    try {
      ctx.clearRect(0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
      ctx.drawImage(image, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
      const { data } = ctx.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE);

      let rSum = 0;
      let gSum = 0;
      let bSum = 0;
      let weightSum = 0;

      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 128) {
          continue;
        }

        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        const sat = max === 0 ? 0 : (max - min) / max;
        const lum = (r + g + b) / 3;

        if (lum < 26 || lum > 238) {
          continue;
        }

        const weight = 0.25 + sat * 2.8;
        rSum += r * weight;
        gSum += g * weight;
        bSum += b * weight;
        weightSum += weight;
      }

      if (weightSum === 0) {
        return DEFAULT_RGB;
      }

      let r = Math.round(rSum / weightSum);
      let g = Math.round(gSum / weightSum);
      let b = Math.round(bSum / weightSum);
      const peak = Math.max(r, g, b, 1);
      const low = Math.min(r, g, b);
      const resultSat = (peak - low) / peak;

      // Monochrome/desaturated covers keep crisp Helium Prism cobalt instead of dull gray.
      if (resultSat < 0.16) {
        return DEFAULT_RGB;
      }

      if (peak < 130) {
        const boost = 130 / peak;
        r = Math.min(255, Math.round(r * boost));
        g = Math.min(255, Math.round(g * boost));
        b = Math.min(255, Math.round(b * boost));
      }

      return `${r}, ${g}, ${b}`;
    } catch {
      return DEFAULT_RGB;
    }
  }

  function loadAndApplyGlow(src) {
    const token = ++requestToken;
    const probe = new Image();
    probe.crossOrigin = "anonymous";
    probe.decoding = "async";

    probe.addEventListener(
      "load",
      () => {
        if (token === requestToken) {
          setGlowRgb(extractFromImage(probe));
        }
      },
      { once: true },
    );

    probe.addEventListener(
      "error",
      () => {
        if (token === requestToken) {
          setGlowRgb(DEFAULT_RGB);
        }
      },
      { once: true },
    );

    probe.src = src;
  }

  function sync() {
    syncTimer = 0;
    bindVideo();
    syncPlayerOpenAttr();
    cleanMiniPlayerByline();

    const { title, artist } = readTrackInfo();
    nowPlaying.update({
      title,
      artist,
      playback: document.documentElement.dataset.prismPlayback || "",
    });

    const img = findCoverImage();
    const src = img?.currentSrc || img?.src || "";

    if (!src || src.startsWith("data:") || src === lastSrc) {
      return;
    }

    const hadPrevious = lastSrc !== "";
    lastSrc = src;
    loadAndApplyGlow(src);

    if (hadPrevious) {
      onTrackChange?.();
    }
  }

  function scheduleSync() {
    if (syncTimer) {
      return;
    }

    syncTimer = window.setTimeout(() => {
      requestAnimationFrame(sync);
    }, OBSERVER_THROTTLE_MS);
  }

  const target = document.body || document.documentElement;
  const observer = new MutationObserver(scheduleSync);
  observer.observe(target, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["src", "player-page-open", "player-ui-state"],
  });
  sync();
}

function bootstrap() {
  const shimmer = createShimmerController();
  shimmer.init();
  initObservers(() => shimmer.pulse());
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootstrap, { once: true });
} else {
  bootstrap();
}
