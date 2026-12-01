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
    const cap = compact ? 90 : 140;
    const density = compact ? 38000 : 70000;
    const count = Math.min(cap, Math.max(compact ? 24 : 32, Math.round(width * height / density)));
    flakes = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: 3 + Math.random() * 2.8,
      speed: 0.16 + Math.random() * 0.35,
      drift: 0.25 + Math.random() * 0.6,
      phase: Math.random() * Math.PI * 2,
      rotation: Math.random() * Math.PI,
      rotationSpeed: (Math.random() - 0.5) * 0.006,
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
      flake.rotation += flake.rotationSpeed;
      if (flake.y > height + flake.radius) {
        flake.y = -flake.radius;
        flake.x = Math.random() * width;
      }
      if (flake.x < -flake.radius) flake.x = width + flake.radius;
      if (flake.x > width + flake.radius) flake.x = -flake.radius;

      drawSnowflake(flake);
    });
  }

  function drawSnowflake(flake) {
    context.save();
    context.translate(flake.x, flake.y);
    context.rotate(flake.rotation);
    context.strokeStyle = flake.champagne
      ? `rgba(222, 198, 155, ${flake.opacity})`
      : `rgba(255, 255, 255, ${flake.opacity})`;
    context.lineWidth = 0.8;
    context.lineCap = 'round';

    for (let arm = 0; arm < 6; arm += 1) {
      context.save();
      context.rotate(arm * Math.PI / 3);
      context.beginPath();
      context.moveTo(0, 0);
      context.lineTo(0, -flake.radius);
      context.moveTo(0, -flake.radius * 0.48);
      context.lineTo(-flake.radius * 0.28, -flake.radius * 0.72);
      context.moveTo(0, -flake.radius * 0.48);
      context.lineTo(flake.radius * 0.28, -flake.radius * 0.72);
      context.stroke();
      context.restore();
    }

    context.restore();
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
