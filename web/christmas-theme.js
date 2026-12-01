(function () {
  const CHRISTMAS_MODE = true;
  const script = document.currentScript;
  const stylesheetUrl = script ? new URL('christmas-theme.css', script.src).href : null;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let active = false;
  let stylesheet = null;
  let banner = null;
  let canvas = null;
  let context = null;
  let animationFrame = 0;
  let lastFrameTime = 0;
  let flakes = [];
  let width = 0;
  let height = 0;
  let pixelRatio = 1;

  window.setChristmasThemeEnabled = function (enabled) {
    if (CHRISTMAS_MODE && enabled === true) enable();
    else disable();
  };
  window.dispatchEvent(new Event('christmas-theme-ready'));

  function enable() {
    if (active) return;
    active = true;
    document.documentElement.classList.add('christmas-mode');

    if (stylesheetUrl) {
      stylesheet = document.createElement('link');
      stylesheet.rel = 'stylesheet';
      stylesheet.href = stylesheetUrl;
      stylesheet.onerror = error => console.error('Christmas theme stylesheet failed to load.', error);
      document.head.append(stylesheet);
    }

    banner = document.createElement('div');
    banner.className = 'christmas-season-banner';
    banner.setAttribute('role', 'region');
    banner.setAttribute('aria-label', 'Christmas season announcement');
    banner.style.cssText = 'display:flex;align-items:center;justify-content:center;gap:12px;min-height:54px;padding:8px 16px;box-sizing:border-box;background:#7b263b;color:#fff;text-align:center;border-bottom:3px solid #24483a';

    const star = document.createElement('span');
    star.className = 'christmas-banner-star';
    star.setAttribute('aria-hidden', 'true');
    star.textContent = '✦';

    const message = document.createElement('span');
    message.className = 'christmas-banner-message';
    const title = document.createElement('strong');
    title.textContent = 'Merry Christmas';
    const subtitle = document.createElement('span');
    subtitle.textContent = 'A season of faith, joy & grace';
    message.append(title, subtitle);
    banner.append(star, message, star.cloneNode(true));
    document.body.prepend(banner);

    canvas = document.createElement('canvas');
    canvas.className = 'christmas-snow';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:fixed;z-index:2;inset:0;width:100vw;height:100vh;height:100dvh;pointer-events:none';
    context = canvas.getContext('2d');
    document.body.append(canvas);

    if (!context) {
      console.error('Christmas snowfall is unavailable because canvas could not be initialized.');
      return;
    }

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas, { passive: true });
    document.addEventListener('visibilitychange', handleVisibilityChange);
    reducedMotion.addEventListener('change', handleMotionChange);
    startSnow();
  }

  function disable() {
    if (!active) return;
    active = false;
    stopSnow();
    window.removeEventListener('resize', resizeCanvas);
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    reducedMotion.removeEventListener('change', handleMotionChange);
    document.documentElement.classList.remove('christmas-mode');
    if (banner) banner.remove();
    if (canvas) canvas.remove();
    if (stylesheet) stylesheet.remove();
    banner = null;
    canvas = null;
    context = null;
    stylesheet = null;
  }

  function resizeCanvas() {
    if (!canvas || !context) return;
    width = window.innerWidth;
    height = window.innerHeight;
    pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

    const compact = window.matchMedia('(max-width: 600px), (pointer: coarse)').matches;
    const cap = compact ? 14 : 40;
    const count = Math.min(cap, Math.max(8, Math.round(width / (compact ? 30 : 34))));
    flakes = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: 1.35 + Math.random() * 1.45,
      speed: 0.16 + Math.random() * 0.35,
      drift: 0.25 + Math.random() * 0.6,
      phase: Math.random() * Math.PI * 2,
      opacity: 0.3 + Math.random() * 0.4,
      champagne: Math.random() < 0.2
    }));
  }

  function stopSnow() {
    if (animationFrame) window.cancelAnimationFrame(animationFrame);
    animationFrame = 0;
    if (context) context.clearRect(0, 0, width, height);
  }

  function drawSnow(time) {
    if (!active || reducedMotion.matches || document.hidden) {
      stopSnow();
      return;
    }

    animationFrame = window.requestAnimationFrame(drawSnow);
    if (time - lastFrameTime < 40) return;
    lastFrameTime = time;
    context.clearRect(0, 0, width, height);

    flakes.forEach(flake => {
      flake.y += flake.speed;
      flake.x += Math.sin(time * 0.0003 + flake.phase) * flake.drift * 0.08;
      if (flake.y > height + 4) {
        flake.y = -4;
        flake.x = Math.random() * width;
      }
      if (flake.x < -4) flake.x = width + 4;
      if (flake.x > width + 4) flake.x = -4;

      context.beginPath();
      context.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
      context.fillStyle = flake.champagne
        ? `rgba(222, 198, 155, ${flake.opacity})`
        : `rgba(255, 255, 255, ${flake.opacity})`;
      context.fill();
    });
  }

  function startSnow() {
    if (active && !reducedMotion.matches && !document.hidden && context && !animationFrame) {
      animationFrame = window.requestAnimationFrame(drawSnow);
    }
  }

  function handleVisibilityChange() {
    if (document.hidden) stopSnow();
    else startSnow();
  }

  function handleMotionChange() {
    if (reducedMotion.matches) stopSnow();
    else startSnow();
  }
})();
