/**
 * Viral Yadav Portfolio — Interactive Canvas & 3D Depth Engine
 */

(function () {
  'use strict';

  const TOTAL_FRAMES = 145;
  const FRAME_DIR = 'frames_compressed_high_quality';
  const LERP_FACTOR = 0.085; // Butter-smooth cinematic interpolation
  const CIRCLE_CIRCUMFERENCE = 283; // 2 * Math.PI * 45

  // DOM Elements
  const canvas = document.getElementById('frame-canvas');
  const ctx = canvas ? canvas.getContext('2d', { alpha: false }) : null;
  const loader = document.getElementById('loader');
  const loaderPercent = document.getElementById('loader-percent');
  const progressCircle = document.getElementById('progress-circle');
  const scrollHint = document.getElementById('scroll-hint');
  const toolsScatterLayer = document.querySelector('.hero-tools-scatter-layer');
  const navLinks = document.querySelectorAll('.nav-link');
  const sections = document.querySelectorAll('section[id], footer[id]');

  // Animation State
  const images = new Array(TOTAL_FRAMES);
  let preloadStarted = false;
  let loadedKeyCount = 0;
  let currentFrame = 0;
  let targetFrame = 0;
  let renderedFrameIndex = -1;
  let isLoaded = false;
  let rafId = null;

  function isMobileViewport() {
    return window.innerWidth <= 768;
  }

  function hydrateVideos(videoElements, preloadMode = 'metadata') {
    videoElements.forEach((v) => {
      v.muted = true;
      v.defaultMuted = true;
      v.playsInline = true;
      v.setAttribute('muted', '');
      v.setAttribute('playsinline', '');
      v.setAttribute('webkit-playsinline', '');
      if (!v.getAttribute('src') && v.dataset.src) {
        v.preload = preloadMode;
        v.src = v.dataset.src;
      } else if (preloadMode === 'auto' && v.preload !== 'auto') {
        v.preload = 'auto';
      }
    });
  }

  function safePlayVideo(v) {
    v.muted = true;
    v.defaultMuted = true;
    v.playsInline = true;
    v.setAttribute('muted', '');
    v.setAttribute('playsinline', '');
    v.setAttribute('webkit-playsinline', '');
    v.dataset.wantPlay = '1';

    const attempt = () => {
      if (v.dataset.wantPlay !== '1') return;
      const p = v.play();
      if (p !== undefined) {
        p.catch(() => {});
      }
    };

    if (!v.dataset.canplayBound) {
      v.dataset.canplayBound = '1';
      v.addEventListener('canplay', () => {
        if (v.dataset.wantPlay === '1' && v.paused) {
          attempt();
        }
      });
    }

    attempt();
  }

  function safePauseVideo(v) {
    v.dataset.wantPlay = '0';
    v.pause();
  }

  // Frame file path generator
  function getFramePath(index) {
    const paddedIndex = String(index).padStart(6, '0');
    return `${FRAME_DIR}/frame_${paddedIndex}.jpg`;
  }

  function isFrameReady(idx) {
    const img = images[idx];
    return Boolean(img && img.complete && img.naturalWidth > 0);
  }

  function findNearestLoadedFrame(targetIdx) {
    if (isFrameReady(targetIdx)) return images[targetIdx];
    for (let offset = 1; offset < TOTAL_FRAMES; offset++) {
      const forward = targetIdx + offset;
      if (forward < TOTAL_FRAMES && isFrameReady(forward)) return images[forward];
      const backward = targetIdx - offset;
      if (backward >= 0 && isFrameReady(backward)) return images[backward];
    }
    return null;
  }

  // Set Canvas Resolution with High-DPI Support
  function resizeCanvas() {
    if (!canvas || !ctx || isMobileViewport()) return;

    if (!preloadStarted) {
      preloadImages();
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;

    // Re-draw current frame
    renderedFrameIndex = -1;
    drawFrame(Math.round(currentFrame));
  }

  // Draw image with typography cleanly positioned with zero hair/ear overlap
  function drawFrame(frameIndex) {
    if (!canvas || !ctx || isMobileViewport()) return;

    const clampedIndex = Math.max(0, Math.min(TOTAL_FRAMES - 1, frameIndex));
    const img = findNearestLoadedFrame(clampedIndex);

    if (!img) {
      return;
    }

    const cWidth = canvas.width;
    const cHeight = canvas.height;
    const iWidth = img.naturalWidth;
    const iHeight = img.naturalHeight;

    // Calculate aspect ratio covering
    const scale = Math.max(cWidth / iWidth, cHeight / iHeight);
    const drawWidth = iWidth * scale;
    const drawHeight = iHeight * scale;
    const drawX = (cWidth - drawWidth) / 2;
    const drawY = (cHeight - drawHeight) / 2;

    // Step 1: Draw base video frame
    ctx.drawImage(img, drawX, drawY, drawWidth, drawHeight);

    // Step 2: Render typography in hero section
    const scrollY = window.scrollY || window.pageYOffset;
    const heroHeight = window.innerHeight;
    const heroOpacity = Math.max(0, Math.min(1, 1 - (scrollY / (heroHeight * 0.75))));

    if (toolsScatterLayer) {
      toolsScatterLayer.style.opacity = heroOpacity;
      toolsScatterLayer.style.pointerEvents = heroOpacity > 0.05 ? 'auto' : 'none';
    }

    if (heroOpacity > 0.01) {
      // Subject face anchor in original 1920x1080 frame
      const faceCenterX = drawX + drawWidth * 0.535;
      const faceCenterY = drawY + drawHeight * 0.36;

      // Font size proportionally scaled to video height for crisp framing
      const fontSize = Math.max(drawHeight * 0.205, cWidth * 0.105);
      const smallFontSize = fontSize * 0.24;

      ctx.save();
      ctx.globalAlpha = heroOpacity;
      ctx.fillStyle = '#FFFFFF';
      ctx.textBaseline = 'top';

      // Measure text widths
      ctx.font = `${fontSize}px 'Bebas Neue', 'Anton', sans-serif`;
      const viralWidth = ctx.measureText('VIRAL').width;

      // "VIRAL" right edge sits beside the left cheek/jaw
      const gapLeft = drawWidth * 0.088;
      const viralX = faceCenterX - gapLeft - viralWidth;
      const viralY = faceCenterY - fontSize * 0.32;

      // "I AM" sits directly above the "V" in "VIRAL"
      const iamX = viralX + 2;
      const iamY = viralY - smallFontSize * 1.05;

      // "YADAV" shifted clearly past the hair and right ear with comfortable margin
      const gapRight = drawWidth * 0.112;
      const yadavX = faceCenterX + gapRight;
      const yadavY = viralY;

      // Draw "I AM"
      ctx.font = `${smallFontSize}px 'Bebas Neue', 'Anton', sans-serif`;
      ctx.fillText('I AM', iamX, iamY);

      // Draw "VIRAL"
      ctx.font = `${fontSize}px 'Bebas Neue', 'Anton', sans-serif`;
      ctx.fillText('VIRAL', viralX, viralY);

      // Draw "YADAV" (cleanly positioned past ear and hair)
      ctx.fillText('YADAV', yadavX, yadavY);
      ctx.restore();
    }

    renderedFrameIndex = clampedIndex;
  }

  // Update target frame from window scroll position
  function updateScrollState() {
    const scrollY = window.scrollY || window.pageYOffset;

    // Map animation smoothly across full page scroll
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    if (maxScroll > 0) {
      const scrollFraction = Math.max(0, Math.min(1, scrollY / maxScroll));
      targetFrame = scrollFraction * (TOTAL_FRAMES - 1);
    }

    // Scroll Hint visibility
    if (scrollHint) {
      if (scrollY > 50) {
        scrollHint.classList.add('hidden');
      } else {
        scrollHint.classList.remove('hidden');
      }
    }

    // Active Navigation Link Highlighting
    let currentSection = '';
    sections.forEach((section) => {
      const sectionTop = section.offsetTop - 200;
      const sectionHeight = section.offsetHeight;
      if (scrollY >= sectionTop && scrollY < sectionTop + sectionHeight) {
        currentSection = section.getAttribute('id');
      }
    });

    navLinks.forEach((link) => {
      link.classList.remove('active');
      if (link.getAttribute('href') === `#${currentSection}`) {
        link.classList.add('active');
      }
    });
  }

  // Main Render Loop (Butter-smooth Lerp)
  function renderLoop() {
    if (!isMobileViewport()) {
      currentFrame += (targetFrame - currentFrame) * LERP_FACTOR;

      const targetFrameInt = Math.round(currentFrame);
      if (targetFrameInt !== renderedFrameIndex || window.scrollY < window.innerHeight) {
        drawFrame(targetFrameInt);
      }
    }

    rafId = requestAnimationFrame(renderLoop);
  }

  function loadSingleFrame(index, onDone) {
    if (images[index]) {
      if (onDone) onDone();
      return;
    }
    const img = new Image();
    img.decoding = 'async';
    images[index] = img;
    const finish = () => {
      if (onDone) onDone();
    };
    img.onload = finish;
    img.onerror = finish;
    img.src = getFramePath(index);
  }

  function loadRemainingFramesInBackground(keySet) {
    const remaining = [];
    for (let i = 0; i < TOTAL_FRAMES; i++) {
      if (!keySet.has(i)) remaining.push(i);
    }

    let cursor = 0;
    const CONCURRENCY = 6;

    function nextWorker() {
      if (cursor >= remaining.length) return;
      const idx = remaining[cursor++];
      loadSingleFrame(idx, nextWorker);
    }

    for (let w = 0; w < CONCURRENCY; w++) {
      nextWorker();
    }
  }

  // Fast staged frame preloader: critical keyframes first, remaining frames in background
  function preloadImages() {
    if (preloadStarted) return;
    preloadStarted = true;

    // On mobile, hero canvas is hidden — skip downloading 40MB of desktop frames and open immediately
    if (isMobileViewport()) {
      onAllAssetsReady(true);
      return;
    }

    const keyFrames = [];
    for (let i = 0; i < TOTAL_FRAMES; i += 8) {
      keyFrames.push(i);
    }
    if (keyFrames[keyFrames.length - 1] !== TOTAL_FRAMES - 1) {
      keyFrames.push(TOTAL_FRAMES - 1);
    }

    const keySet = new Set(keyFrames);
    const totalKeys = keyFrames.length;
    const READY_THRESHOLD = Math.min(totalKeys, 10);

    // Safety fallback so slow connections never stall on the preloader
    const safetyTimer = setTimeout(() => {
      if (!isLoaded) {
        onAllAssetsReady(false);
        loadRemainingFramesInBackground(keySet);
      }
    }, 1500);

    keyFrames.forEach((frameIdx) => {
      loadSingleFrame(frameIdx, () => {
        loadedKeyCount++;
        const percent = Math.min(100, Math.floor((loadedKeyCount / READY_THRESHOLD) * 100));

        if (loaderPercent) {
          loaderPercent.textContent = `${percent}%`;
        }
        if (progressCircle) {
          const offset = CIRCLE_CIRCUMFERENCE - (percent / 100) * CIRCLE_CIRCUMFERENCE;
          progressCircle.style.strokeDashoffset = offset;
        }

        if (frameIdx === 0 && renderedFrameIndex === -1) {
          resizeCanvas();
          drawFrame(0);
        }

        if (!isLoaded && isFrameReady(0) && loadedKeyCount >= READY_THRESHOLD) {
          clearTimeout(safetyTimer);
          onAllAssetsReady(false);
          loadRemainingFramesInBackground(keySet);
        }
      });
    });
  }

  // Finish preloading and activate experience
  function onAllAssetsReady(instant) {
    if (isLoaded) return;
    isLoaded = true;

    const delay = instant ? 50 : 180;
    setTimeout(() => {
      if (loader) loader.classList.add('loaded');
      document.body.classList.add('hero-tools-ready');
      updateScrollState();

      if (!isMobileViewport()) {
        resizeCanvas();
        if (!rafId) {
          rafId = requestAnimationFrame(renderLoop);
        }
      }
    }, delay);
  }

  // Smooth Anchor Navigation
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener('click', function (e) {
      const targetId = this.getAttribute('href');
      if (targetId === '#') return;

      const targetEl = document.querySelector(targetId);
      if (targetEl) {
        e.preventDefault();
        targetEl.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      }
    });
  });

  // Ensure fonts are loaded before initial canvas draw
  if (document.fonts) {
    document.fonts.ready.then(() => {
      renderedFrameIndex = -1;
      drawFrame(Math.round(currentFrame));
    });
  }

  // Scroll Reveal Observer for Experience & Section Media
  function initScrollReveal() {
    const revealElements = document.querySelectorAll('.scroll-reveal-up');
    if ('IntersectionObserver' in window && revealElements.length > 0) {
      const revealObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      }, {
        root: null,
        rootMargin: '0px 0px -50px 0px',
        threshold: 0.12
      });

      revealElements.forEach(el => revealObserver.observe(el));
    } else {
      revealElements.forEach(el => el.classList.add('is-visible'));
    }

    // Subtle cinematic reveal for Hero Stats Panel (starts at 12% opacity, eases to 100% once)
    const statsPanel = document.querySelector('.hero-stats-panel');
    if (statsPanel) {
      if ('IntersectionObserver' in window) {
        const statsObserver = new IntersectionObserver((entries, observer) => {
          entries.forEach(entry => {
            if (entry.isIntersecting || entry.boundingClientRect.top < 0) {
              entry.target.classList.add('is-visible');
              observer.unobserve(entry.target);
            }
          });
        }, {
          root: null,
          rootMargin: '0px 0px -15% 0px',
          threshold: 0.3
        });

        statsObserver.observe(statsPanel);
      } else {
        statsPanel.classList.add('is-visible');
      }
    }
  }

  // =========================================================================
  // NaviSavi 3D Curved Video Carousel Gallery (Reference Match)
  // =========================================================================
  function initNaviSaviReelsGallery() {
    const viewport = document.getElementById('reelsFlowViewport');
    const items = Array.from(document.querySelectorAll('.reel-item'));
    if (!viewport || items.length === 0) return;

    const count = items.length; // 11
    let currentX = 0;
    let baseSpeed = 0.85; // Slow, cinematic drift from left to right
    let targetSpeed = baseSpeed;
    let currentSpeed = baseSpeed;
    let isHovered = false;
    let isDragging = false;
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let dragVelocity = 0;
    let isTouchAction = false;
    let isVisible = false;
    let videosHydrated = false;
    let resumeTimeout = null;

    const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) {
      baseSpeed = 0;
      targetSpeed = 0;
      currentSpeed = 0;
    }

    function checkIsMobile() {
      return window.innerWidth <= 768;
    }

    function getCardSpacing() {
      const winW = window.innerWidth;
      if (winW <= 768) {
        return 190;
      } else if (winW <= 1024) {
        return 235;
      } else {
        return Math.max(275, Math.ceil((winW + 600) / count));
      }
    }

    function renderGallery() {
      const spacing = getCardSpacing();
      const totalWidth = count * spacing;
      const vpWidth = window.innerWidth;
      const halfVp = vpWidth / 2;

      items.forEach((item, index) => {
        let rawPos = (currentX + index * spacing) % totalWidth;
        if (rawPos < 0) rawPos += totalWidth;

        const x = rawPos - (totalWidth / 2);
        const nx = x / halfVp;
        const rotateY = -nx * 24;
        const z = -Math.pow(Math.min(Math.abs(nx), 2.2), 1.25) * 85;
        const scale = Math.max(0.78, 1.0 - Math.min(Math.abs(nx) * 0.08, 0.20));
        const zIndex = Math.round(100 - Math.abs(nx) * 50);

        item.style.transform = `translate3d(${x.toFixed(2)}px, 0, ${z.toFixed(2)}px) rotateY(${rotateY.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
        item.style.zIndex = zIndex;
      });
    }

    function ensureReelsHydrated() {
      if (videosHydrated) return;
      videosHydrated = true;
      const reelVideos = items
        .map(item => item.querySelector('.reel-video-element'))
        .filter(Boolean);
      hydrateVideos(reelVideos, 'auto');
    }

    function startAllVideos() {
      ensureReelsHydrated();
      items.forEach(item => {
        const video = item.querySelector('.reel-video-element');
        if (video) {
          safePlayVideo(video);
        }
      });
    }

    function pauseAllVideos() {
      items.forEach(item => {
        const video = item.querySelector('.reel-video-element');
        if (video) {
          safePauseVideo(video);
        }
      });
    }

    items.forEach(item => {
      item.addEventListener('mouseenter', () => {
        if (!checkIsMobile()) {
          isHovered = true;
          item.classList.add('is-hovered');
        }
      });

      item.addEventListener('mouseleave', () => {
        if (!checkIsMobile()) {
          isHovered = false;
          item.classList.remove('is-hovered');
        }
      });

      item.addEventListener('click', () => {
        if (isDragging) return;
        const video = item.querySelector('.reel-video-element');
        if (video) {
          if (video.paused) {
            video.play().catch(() => {});
          } else {
            video.pause();
          }
        }
      });
    });

    function onPointerDown(e) {
      if (e.button !== undefined && e.button !== 0) return;
      isDragging = true;
      isTouchAction = !!(e.touches && e.touches.length > 0);
      startX = e.clientX || (e.touches && e.touches[0].clientX) || 0;
      startY = e.clientY || (e.touches && e.touches[0].clientY) || 0;
      lastX = startX;
      dragVelocity = 0;
      if (resumeTimeout) clearTimeout(resumeTimeout);
    }

    function onPointerMove(e) {
      if (!isDragging) return;
      const clientX = e.clientX || (e.touches && e.touches[0].clientX) || 0;
      const clientY = e.clientY || (e.touches && e.touches[0].clientY) || 0;

      if (isTouchAction && checkIsMobile()) {
        const diffY = Math.abs(clientY - startY);
        const diffX = Math.abs(clientX - startX);
        if (diffY > 15 && diffY > diffX * 1.5) {
          isDragging = false;
          return;
        }
      }

      const deltaX = clientX - lastX;
      lastX = clientX;

      currentX += deltaX;
      dragVelocity = deltaX;
      renderGallery();
    }

    function onPointerUp() {
      isDragging = false;

      const isMobile = checkIsMobile();
      currentSpeed = dragVelocity * 0.4;

      if (resumeTimeout) clearTimeout(resumeTimeout);
      resumeTimeout = setTimeout(() => {
        if (isMobile) {
          targetSpeed = 0.85;
        } else if (!prefersReducedMotion) {
          targetSpeed = baseSpeed;
        }
      }, isMobile ? 300 : 1200);
    }

    viewport.addEventListener('mousedown', onPointerDown);
    window.addEventListener('mousemove', onPointerMove, { passive: true });
    window.addEventListener('mouseup', onPointerUp);

    viewport.addEventListener('touchstart', onPointerDown, { passive: true });
    window.addEventListener('touchmove', onPointerMove, { passive: true });
    window.addEventListener('touchend', onPointerUp);
    window.addEventListener('touchcancel', onPointerUp);

    function animationLoop() {
      const isMobile = checkIsMobile();
      if (isVisible) {
        const effectiveHovered = isMobile ? false : isHovered;

        if (effectiveHovered || isDragging) {
          currentSpeed += (0 - currentSpeed) * 0.14;
        } else {
          const speedTarget = isMobile ? 0.85 : (prefersReducedMotion ? 0 : baseSpeed);
          currentSpeed += (speedTarget - currentSpeed) * 0.05;
        }

        if (Math.abs(currentSpeed) > 0.001) {
          currentX += currentSpeed;

          const spacing = getCardSpacing();
          const totalWidth = count * spacing;
          if (totalWidth > 0) {
            if (currentX >= totalWidth) {
              currentX %= totalWidth;
            } else if (currentX < 0) {
              currentX = (currentX % totalWidth) + totalWidth;
            }
          }

          renderGallery();
        }
      }

      requestAnimationFrame(animationLoop);
    }

    if ('IntersectionObserver' in window) {
      const preloadObserver = new IntersectionObserver((entries, obs) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            ensureReelsHydrated();
            obs.disconnect();
          }
        });
      }, { rootMargin: '1800px 0px 1800px 0px', threshold: 0.01 });
      preloadObserver.observe(viewport);

      const visibilityObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          isVisible = entry.isIntersecting;
          if (isVisible) {
            startAllVideos();
          } else {
            pauseAllVideos();
          }
        });
      }, { rootMargin: '120px 0px 120px 0px', threshold: 0.01 });

      visibilityObserver.observe(viewport);
    } else {
      isVisible = true;
      startAllVideos();
    }

    window.addEventListener('resize', renderGallery, { passive: true });
    renderGallery();
    requestAnimationFrame(animationLoop);
  }

  // =========================================================================
  // Product Launch: 4-Layer Scroll-Driven Stacked Video Animation
  // =========================================================================
  function initProductLaunchScrollStack() {
    const section = document.getElementById('launchShowcase');
    const cards = Array.from(document.querySelectorAll('.launch-card'));
    const videos = Array.from(document.querySelectorAll('.launch-video'));

    if (!section || cards.length === 0) return;

    let targetProgress = 0;
    let currentProgress = 0;
    let isVisible = false;

    function cubicEase(t) {
      return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }

    function updateLaunchProgress() {
      const rect = section.getBoundingClientRect();
      const totalScrollable = section.offsetHeight - window.innerHeight;

      if (totalScrollable <= 0) return;

      const scrolled = -rect.top;
      targetProgress = Math.max(0, Math.min(1, scrolled / totalScrollable));
    }

    function renderStack() {
      const stackOffset = {
        x: -44,
        y: -32,
        z: -40,
        scale: 0.94
      };

      const transitionEnd = 0.85;
      const t = Math.max(0, Math.min(1, currentProgress / transitionEnd));
      const ease = cubicEase(t);

      if (cards[0]) {
        if (currentProgress < transitionEnd) {
          const x = ease * 12;
          const y = ease * 145;
          const z = -ease * 220;
          const rotateX = -ease * 14;
          const scale = 1 - ease * 0.12;
          const opacity = Math.max(0, 1 - ease * 1.15);

          cards[0].style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, ${z.toFixed(2)}px) rotateX(${rotateX.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
          cards[0].style.opacity = opacity.toFixed(3);
          cards[0].style.zIndex = 40;
          cards[0].style.pointerEvents = opacity < 0.2 ? 'none' : 'auto';
        } else {
          cards[0].style.transform = `translate3d(12px, 150px, -230px) rotateX(-15deg) scale(0.88)`;
          cards[0].style.opacity = '0';
          cards[0].style.zIndex = 1;
          cards[0].style.pointerEvents = 'none';
        }
      }

      if (cards[1]) {
        const x = (1 - ease) * stackOffset.x;
        const y = (1 - ease) * stackOffset.y;
        const z = (1 - ease) * stackOffset.z;
        const scale = stackOffset.scale + ease * (1 - stackOffset.scale);

        cards[1].style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, ${z.toFixed(2)}px) scale(${scale.toFixed(3)})`;
        cards[1].style.opacity = '1';
        cards[1].style.zIndex = Math.round(20 + ease * 20);
        cards[1].style.pointerEvents = 'auto';
      }
    }

    function animationLoop() {
      if (isVisible) {
        const diff = targetProgress - currentProgress;
        if (Math.abs(diff) > 0.0001) {
          currentProgress += diff * 0.16;
          renderStack();
        }
      }
      requestAnimationFrame(animationLoop);
    }

    function startVideos() {
      hydrateVideos(videos, 'auto');
      videos.forEach(v => safePlayVideo(v));
    }

    function pauseVideos() {
      videos.forEach(v => safePauseVideo(v));
    }

    if ('IntersectionObserver' in window) {
      const preloadObserver = new IntersectionObserver((entries, obs) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            hydrateVideos(videos, 'metadata');
            obs.disconnect();
          }
        });
      }, { rootMargin: '650px 0px 650px 0px', threshold: 0.01 });
      preloadObserver.observe(section);

      const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          isVisible = entry.isIntersecting;
          if (isVisible) {
            startVideos();
            updateLaunchProgress();
            renderStack();
          } else {
            pauseVideos();
          }
        });
      }, { rootMargin: '120px 0px 120px 0px', threshold: 0.01 });

      observer.observe(section);
    } else {
      isVisible = true;
      startVideos();
    }

    window.addEventListener('scroll', updateLaunchProgress, { passive: true });
    window.addEventListener('resize', () => {
      updateLaunchProgress();
      renderStack();
    }, { passive: true });

    updateLaunchProgress();
    currentProgress = targetProgress;
    renderStack();
    requestAnimationFrame(animationLoop);
  }

  // =========================================================================
  // Social Media Posters & Phone Mockup Conveyor Loop (Right -> Left Flow)
  // =========================================================================
  function initSocialMediaPostersConveyor() {
    const section = document.getElementById('postersShowcase');
    const cards = Array.from(document.querySelectorAll('.poster-card-item'));
    const instaImage = document.getElementById('instaActiveImage');

    if (!section || cards.length === 0 || !instaImage) return;

    const posterImages = [
      'Social Media/1.png',
      'Social Media/2.png',
      'Social Media/3.png',
      'Social Media/4.png',
      'Social Media/5.png',
      'Social Media/6.png'
    ];

    const N = posterImages.length;
    const baseCenterIndex = 2;
    const totalScrollSteps = 6;

    let targetProgress = 0;
    let currentProgress = 0;
    let isVisible = false;
    let currentActiveIndex = baseCenterIndex;

    function updatePostersProgress() {
      const rect = section.getBoundingClientRect();
      const totalScrollable = section.offsetHeight - window.innerHeight;

      if (totalScrollable <= 0) return;

      const scrolled = -rect.top;
      targetProgress = Math.max(0, Math.min(1, scrolled / totalScrollable));
    }

    function renderConveyor() {
      const currentStep = baseCenterIndex + (currentProgress * totalScrollSteps);

      const viewportWidth = window.innerWidth;
      const isMobileSmall = viewportWidth <= 480;
      const isMobile = viewportWidth <= 768;
      const isTablet = viewportWidth <= 1024;
      const cardWidth = isMobileSmall ? 165 : (isMobile ? 190 : (isTablet ? 220 : 255));
      const gap = isMobileSmall ? 18 : (isMobile ? 22 : 32);
      const pitch = cardWidth + gap;

      cards.forEach((card, idx) => {
        let diff = (idx - currentStep) % N;
        while (diff < -N / 2) diff += N;
        while (diff >= N / 2) diff -= N;

        const x = diff * pitch;
        const absDiff = Math.abs(diff);
        const scale = Math.max(0.72, 1 - absDiff * 0.08);
        const opacity = Math.max(0, 1 - Math.max(0, absDiff - 1.8) * 0.45);
        const zIndex = Math.round(20 - absDiff * 3);

        card.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0) scale(${scale.toFixed(3)})`;
        card.style.opacity = opacity.toFixed(3);
        card.style.zIndex = zIndex;
      });

      const activeIdx = ((Math.round(currentStep) % N) + N) % N;
      if (activeIdx !== currentActiveIndex) {
        currentActiveIndex = activeIdx;
        instaImage.style.opacity = '0.4';
        instaImage.style.transform = 'scale(0.96)';
        setTimeout(() => {
          instaImage.src = posterImages[currentActiveIndex];
          instaImage.style.opacity = '1';
          instaImage.style.transform = 'scale(1)';
        }, 60);
      }
    }

    function animationLoop() {
      if (isVisible) {
        const diff = targetProgress - currentProgress;
        if (Math.abs(diff) > 0.0001) {
          currentProgress += diff * 0.14;
          renderConveyor();
        }
      }
      requestAnimationFrame(animationLoop);
    }

    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          isVisible = entry.isIntersecting;
          if (isVisible) {
            updatePostersProgress();
            renderConveyor();
          }
        });
      }, { threshold: 0.01 });

      observer.observe(section);
    } else {
      isVisible = true;
    }

    window.addEventListener('scroll', updatePostersProgress, { passive: true });
    window.addEventListener('resize', () => {
      updatePostersProgress();
      renderConveyor();
    }, { passive: true });

    updatePostersProgress();
    currentProgress = targetProgress;
    renderConveyor();
    requestAnimationFrame(animationLoop);
  }

  // =========================================================================
  // Five-Year Career Evolution: Scroll-Driven Vertical Timeline
  // =========================================================================
  function initEvolutionTimeline() {
    const section = document.getElementById('evolution');
    const pinTrack = document.getElementById('evolutionPinTrack');
    const stage = document.getElementById('evolutionStage');
    const lineFill = document.getElementById('evolutionLineFill');
    const mobileLineFill = document.getElementById('evolutionMobileLineFill');
    const nodes = Array.from(document.querySelectorAll('.evolution-node'));
    const milestones = Array.from(document.querySelectorAll('.evolution-milestone'));
    const videos2022Wrap = document.getElementById('evolution2022Videos');
    const videos2022 = Array.from(document.querySelectorAll('.evolution-video'));
    const deck2023 = document.getElementById('evolution2023Deck');
    const deckCards = deck2023 ? Array.from(deck2023.querySelectorAll('.evolution-deck-card')) : [];
    const stageContainer = section.querySelector('.evolution-stage-container');
    const milestone2023 = milestones[1] || null;
    const milestone2023Body = milestone2023 ? milestone2023.querySelector('.milestone-body-block') : null;
    const orbit2024 = document.getElementById('evolution2024Orbit');
    const orbitItems = orbit2024 ? Array.from(orbit2024.querySelectorAll('.evolution-orbit-item')) : [];
    const orbitVideos = orbit2024 ? Array.from(orbit2024.querySelectorAll('.evolution-orbit-video')) : [];
    const milestone2024 = milestones[2] || null;
    const milestone2024Body = milestone2024 ? milestone2024.querySelector('.milestone-body-block') : null;
    const videos2025Wrap = document.getElementById('evolution2025Videos');
    const videos2025 = videos2025Wrap ? Array.from(videos2025Wrap.querySelectorAll('.evolution-2025-video')) : [];
    const milestone2025 = milestones[3] || null;
    const milestone2025Body = milestone2025 ? milestone2025.querySelector('.milestone-body-block') : null;
    const stage2026 = document.getElementById('evolution2026Stage');
    const teamAvatars2026 = stage2026 ? Array.from(stage2026.querySelectorAll('.evolution-2026-avatar')) : [];
    const milestone2026 = milestones[4] || null;
    const milestone2026Body = milestone2026 ? milestone2026.querySelector('.milestone-body-block') : null;

    if (!section || !pinTrack || !stage || milestones.length === 0) return;

    const NODE_THRESHOLDS = [0, 0.24, 0.49, 0.74, 0.985];
    const NODE_SCROLL_TARGETS = [0.02, 0.23, 0.445, 0.66, 0.90];
    let targetLine = 0;
    let currentLine = 0;
    let hasEntered = false;
    let activeIndex = -1;
    let isVisible = false;
    let isVideosMobileVisible = false;
    let isDeckMobileVisible = false;
    let isOrbitMobileVisible = false;
    let is2025MobileVisible = false;
    let is2026MobileVisible = false;
    let deckFrontIndex = 0;
    let deckTimer = null;
    let deckOutTimer = null;
    let deckHovered = false;
    let orbitAngle = 0;
    let orbitLastTs = 0;
    let orbitHovered = false;
    let orbitRafId = null;
    let orbit2026Angle = 0;
    let orbit2026LastTs = 0;
    let orbit2026Hovered = false;
    let orbit2026RafId = null;
    let rafId = null;

    function syncDeckMount() {
      if (deck2023 && stageContainer && milestone2023) {
        if (isMobileViewport()) {
          if (deck2023.parentElement !== milestone2023) {
            milestone2023.insertBefore(deck2023, milestone2023Body || null);
          }
        } else if (deck2023.parentElement !== stageContainer) {
          if (videos2022Wrap && videos2022Wrap.nextSibling) {
            stageContainer.insertBefore(deck2023, videos2022Wrap.nextSibling);
          } else {
            stageContainer.appendChild(deck2023);
          }
        }
      }

      if (orbit2024 && stageContainer && milestone2024) {
        if (isMobileViewport()) {
          if (orbit2024.parentElement !== milestone2024) {
            milestone2024.insertBefore(orbit2024, milestone2024Body || null);
          }
        } else if (orbit2024.parentElement !== stageContainer) {
          if (deck2023 && deck2023.nextSibling) {
            stageContainer.insertBefore(orbit2024, deck2023.nextSibling);
          } else {
            stageContainer.appendChild(orbit2024);
          }
        }
      }

      if (videos2025Wrap && stageContainer && milestone2025) {
        if (isMobileViewport()) {
          if (videos2025Wrap.parentElement !== milestone2025) {
            milestone2025.insertBefore(videos2025Wrap, milestone2025Body || null);
          }
        } else if (videos2025Wrap.parentElement !== stageContainer) {
          if (orbit2024 && orbit2024.nextSibling) {
            stageContainer.insertBefore(videos2025Wrap, orbit2024.nextSibling);
          } else {
            stageContainer.appendChild(videos2025Wrap);
          }
        }
      }
      if (stage2026 && stageContainer && milestone2026) {
        if (isMobileViewport()) {
          if (stage2026.parentElement !== milestone2026) {
            milestone2026.insertBefore(stage2026, milestone2026Body || null);
          }
        } else if (stage2026.parentElement !== stageContainer) {
          if (videos2025Wrap && videos2025Wrap.nextSibling) {
            stageContainer.insertBefore(stage2026, videos2025Wrap.nextSibling);
          } else {
            stageContainer.appendChild(stage2026);
          }
        }
      }
    }

    function renderOrbit() {
      if (!orbit2024 || orbitItems.length === 0) return;
      const w = orbit2024.clientWidth || 320;
      const h = orbit2024.clientHeight || 240;
      const rx = w * 0.36;
      const ry = h * 0.34;
      const n = orbitItems.length;

      orbitItems.forEach((item, idx) => {
        const theta = orbitAngle + (idx / n) * Math.PI * 2;
        const x = Math.cos(theta) * rx;
        const y = Math.sin(theta) * ry;
        const depth = (Math.sin(theta) + 1) * 0.5;
        const scale = 0.84 + depth * 0.22;
        const opacity = 0.72 + depth * 0.28;
        const zIndex = Math.round(20 + depth * 40);

        item.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${scale.toFixed(3)})`;
        item.style.opacity = opacity.toFixed(3);
        item.style.zIndex = zIndex;
      });
    }

    function orbitTick(ts) {
      if (!orbitRafId) return;
      if (!orbitLastTs) orbitLastTs = ts;
      const dt = Math.min(0.05, (ts - orbitLastTs) / 1000);
      orbitLastTs = ts;

      if (!orbitHovered) {
        orbitAngle += dt * 0.55;
        renderOrbit();
      }
      orbitRafId = requestAnimationFrame(orbitTick);
    }

    function startOrbit() {
      renderOrbit();
      if (!orbitRafId) {
        orbitLastTs = 0;
        orbitRafId = requestAnimationFrame(orbitTick);
      }
    }

    function stopOrbit() {
      if (orbitRafId) {
        cancelAnimationFrame(orbitRafId);
        orbitRafId = null;
      }
    }

    function sync2024Orbit(showOrbit) {
      if (!orbit2024) return;
      orbit2024.classList.toggle('is-visible', showOrbit);
      const shouldRun = isMobileViewport()
        ? isOrbitMobileVisible
        : (showOrbit && isVisible);
      if (shouldRun) {
        hydrateVideos(orbitVideos, 'auto');
        orbitVideos.forEach(v => safePlayVideo(v));
        startOrbit();
      } else {
        orbitVideos.forEach(v => safePauseVideo(v));
        stopOrbit();
      }
    }

    if (orbit2024) {
      orbit2024.addEventListener('mouseenter', () => { orbitHovered = true; });
      orbit2024.addEventListener('mouseleave', () => { orbitHovered = false; });
    }

    function applyDeckSlots(peelingIndex = -1) {
      const n = deckCards.length;
      if (n === 0) return;
      deckCards.forEach((card, i) => {
        if (i === peelingIndex) {
          card.setAttribute('data-slot', 'out');
        } else {
          const slot = (i - deckFrontIndex + n) % n;
          card.setAttribute('data-slot', String(slot));
        }
      });
    }

    function advanceDeck() {
      const n = deckCards.length;
      if (n < 2) return;
      const outgoing = deckFrontIndex;
      deckFrontIndex = (deckFrontIndex + 1) % n;
      applyDeckSlots(outgoing);

      if (deckOutTimer) clearTimeout(deckOutTimer);
      deckOutTimer = setTimeout(() => {
        if (deckCards[outgoing]) {
          deckCards[outgoing].setAttribute('data-slot', String(n - 1));
        }
      }, 190);
    }

    function startDeckCycle() {
      if (deckTimer || deckCards.length < 2) return;
      deckTimer = setInterval(() => {
        if (!deckHovered) {
          advanceDeck();
        }
      }, 1300);
    }

    function stopDeckCycle() {
      if (deckTimer) {
        clearInterval(deckTimer);
        deckTimer = null;
      }
      if (deckOutTimer) {
        clearTimeout(deckOutTimer);
        deckOutTimer = null;
      }
    }

    function sync2023Deck(showDeck) {
      if (!deck2023) return;
      deck2023.classList.toggle('is-visible', showDeck);
      const shouldCycle = isMobileViewport()
        ? isDeckMobileVisible
        : (showDeck && isVisible);
      if (shouldCycle) {
        startDeckCycle();
      } else {
        stopDeckCycle();
      }
    }

    if (deck2023) {
      deck2023.addEventListener('mouseenter', () => { deckHovered = true; });
      deck2023.addEventListener('mouseleave', () => { deckHovered = false; });
      deck2023.addEventListener('click', () => { advanceDeck(); });
    }

    function sync2025Videos(show2025) {
      if (!videos2025Wrap) return;
      videos2025Wrap.classList.toggle('is-visible', show2025);
      const shouldPlay = isMobileViewport()
        ? is2025MobileVisible
        : (show2025 && isVisible);
      if (shouldPlay) {
        hydrateVideos(videos2025, 'auto');
        videos2025.forEach(v => safePlayVideo(v));
      } else {
        videos2025.forEach(v => safePauseVideo(v));
      }
    }

    function sync2022Videos(showVideos) {
      if (videos2022Wrap) {
        videos2022Wrap.classList.toggle('is-visible', showVideos);
      }
      const shouldPlay = isMobileViewport()
        ? isVideosMobileVisible
        : (showVideos && isVisible);
      if (shouldPlay) {
        hydrateVideos(videos2022, 'auto');
        videos2022.forEach(v => safePlayVideo(v));
      } else {
        videos2022.forEach(v => safePauseVideo(v));
      }
    }

    function render2026Orbit() {
      if (!stage2026 || teamAvatars2026.length === 0) return;
      const w = stage2026.clientWidth || (isMobileViewport() ? 320 : 540);
      const h = stage2026.clientHeight || (isMobileViewport() ? 340 : 480);
      const rx = w * (isMobileViewport() ? 0.37 : 0.39);
      const ry = h * (isMobileViewport() ? 0.14 : 0.16);
      const cy = h * (isMobileViewport() ? 0.62 : 0.60);
      const total = teamAvatars2026.length;

      teamAvatars2026.forEach((avatar, idx) => {
        const theta = orbit2026Angle + (idx / total) * Math.PI * 2;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);
        const x = cosT * rx;
        const y = cy - h * 0.5 + sinT * ry;
        const depthNorm = (sinT + 1) * 0.5;
        const scale = 0.78 + depthNorm * 0.34;
        const z = sinT >= 0 ? Math.round(26 + sinT * 14) : Math.round(14 + sinT * 6);
        const opacity = 0.55 + depthNorm * 0.45;
        avatar.style.transform = `translate3d(calc(-50% + ${x.toFixed(1)}px), calc(-50% + ${y.toFixed(1)}px), 0) scale(${scale.toFixed(3)})`;
        avatar.style.zIndex = String(z);
        avatar.style.opacity = opacity.toFixed(3);
      });
    }

    function step2026Orbit(ts) {
      if (!orbit2026LastTs) orbit2026LastTs = ts;
      const dt = Math.min((ts - orbit2026LastTs) / 1000, 0.05);
      orbit2026LastTs = ts;
      if (!orbit2026Hovered) {
        orbit2026Angle += dt * 0.38;
        render2026Orbit();
      }
      orbit2026RafId = requestAnimationFrame(step2026Orbit);
    }

    function start2026Orbit() {
      if (orbit2026RafId) return;
      orbit2026LastTs = 0;
      orbit2026RafId = requestAnimationFrame(step2026Orbit);
    }

    function stop2026Orbit() {
      if (!orbit2026RafId) return;
      cancelAnimationFrame(orbit2026RafId);
      orbit2026RafId = null;
      orbit2026LastTs = 0;
    }

    function sync2026Stage(show2026) {
      if (!stage2026) return;
      const shouldShow = isMobileViewport() ? is2026MobileVisible : (isVisible && show2026);
      stage2026.classList.toggle('is-visible', shouldShow);
      if (shouldShow) {
        render2026Orbit();
        start2026Orbit();
      } else {
        stop2026Orbit();
      }
    }

    if (stage2026) {
      stage2026.addEventListener('mouseenter', () => { orbit2026Hovered = true; });
      stage2026.addEventListener('mouseleave', () => { orbit2026Hovered = false; });
    }

    syncDeckMount();
    applyDeckSlots(-1);
    renderOrbit();
    render2026Orbit();

    const prefersReducedMotion =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      if (lineFill) lineFill.style.transform = 'scaleY(1)';
      if (mobileLineFill) mobileLineFill.style.transform = 'scaleY(1)';
      nodes.forEach((n, idx) => n.classList.toggle('is-active', idx === 0));
      milestones.forEach(m => m.classList.add('is-active'));
      sync2022Videos(true);
      sync2023Deck(true);
      if (orbit2024) orbit2024.classList.add('is-visible');
      renderOrbit();
      sync2025Videos(true);
      if (stage2026) stage2026.classList.add('is-visible');
      render2026Orbit();
      return;
    }

    function applyMilestoneStates(nextIndex, lineValue) {
      if (nextIndex === activeIndex && lineValue === undefined) return;
      activeIndex = nextIndex;

      milestones.forEach((m, i) => {
        m.classList.toggle('is-active', i === activeIndex);
        m.classList.toggle('is-past', activeIndex > -1 && i < activeIndex);
      });

      nodes.forEach((node, i) => {
        const threshold = NODE_THRESHOLDS[i] ?? 0;
        const reached = activeIndex > -1 && (i <= activeIndex || (lineValue !== undefined && lineValue >= threshold));
        node.classList.toggle('is-active', i === activeIndex);
        node.classList.toggle('is-passed', reached && i < activeIndex);
      });

      sync2022Videos(activeIndex === 0);
      sync2023Deck(activeIndex === 1);
      sync2024Orbit(activeIndex === 2);
      sync2025Videos(activeIndex === 3);
      sync2026Stage(activeIndex === 4);
    }

    function getActiveIndexForLine(lineValue, entered) {
      if (!entered) return -1;
      if (lineValue >= NODE_THRESHOLDS[4]) return 4;
      if (lineValue >= NODE_THRESHOLDS[3]) return 3;
      if (lineValue >= NODE_THRESHOLDS[2]) return 2;
      if (lineValue >= NODE_THRESHOLDS[1]) return 1;
      return 0;
    }

    function updateEvolution() {
      if (isMobileViewport()) {
        const stageRect = stage.getBoundingClientRect();
        const triggerY = window.innerHeight * 0.58;
        const denom = Math.max(1, stageRect.height - 40);
        const mobileProgress = Math.max(0, Math.min(1, (triggerY - stageRect.top) / denom));

        targetLine = mobileProgress;
        currentLine = mobileProgress;
        if (mobileLineFill) {
          mobileLineFill.style.transform = `scaleY(${mobileProgress.toFixed(4)})`;
        }

        let mobileActive = -1;
        if (stageRect.top <= window.innerHeight * 0.82) {
          mobileActive = 0;
          milestones.forEach((m, i) => {
            if (m.getBoundingClientRect().top <= window.innerHeight * 0.66) {
              mobileActive = i;
            }
          });
        }
        applyMilestoneStates(mobileActive, mobileProgress);
        return;
      }

      const rect = pinTrack.getBoundingClientRect();
      const totalScrollable = pinTrack.offsetHeight - window.innerHeight;
      if (totalScrollable <= 0) return;

      const scrolled = -rect.top;
      const rawProgress = Math.max(0, Math.min(1, scrolled / totalScrollable));
      targetLine = Math.max(0, Math.min(1, rawProgress / 0.85));
      hasEntered = rect.top <= window.innerHeight * 0.92;

      const nextActive = getActiveIndexForLine(currentLine, hasEntered);
      if (nextActive !== activeIndex) {
        applyMilestoneStates(nextActive, currentLine);
      }
    }

    function renderLine() {
      if (!isMobileViewport() && lineFill) {
        lineFill.style.transform = `scaleY(${currentLine.toFixed(4)})`;
        const nextActive = getActiveIndexForLine(currentLine, hasEntered);
        if (nextActive !== activeIndex) {
          applyMilestoneStates(nextActive, currentLine);
        }
      }
    }

    function animationLoop() {
      if (!isVisible) {
        rafId = null;
        return;
      }

      const diff = targetLine - currentLine;
      if (Math.abs(diff) > 0.0005) {
        currentLine += diff * 0.18;
        renderLine();
      } else if (currentLine !== targetLine) {
        currentLine = targetLine;
        renderLine();
      }

      rafId = requestAnimationFrame(animationLoop);
    }

    function startLoop() {
      if (!rafId) {
        rafId = requestAnimationFrame(animationLoop);
      }
    }

    nodes.forEach((node, idx) => {
      node.addEventListener('click', () => {
        if (isMobileViewport()) {
          milestones[idx]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          return;
        }
        const totalScrollable = pinTrack.offsetHeight - window.innerHeight;
        if (totalScrollable <= 0) return;
        const trackTop = window.scrollY + pinTrack.getBoundingClientRect().top;
        const targetY = trackTop + (NODE_SCROLL_TARGETS[idx] ?? 0) * totalScrollable;
        window.scrollTo({ top: targetY, behavior: 'smooth' });
      });
    });

    if ('IntersectionObserver' in window) {
      const preloadObserver = new IntersectionObserver((entries, obs) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            hydrateVideos(videos2022, 'auto');
            hydrateVideos(orbitVideos, 'metadata');
            hydrateVideos(videos2025, 'metadata');
            obs.disconnect();
          }
        });
      }, { rootMargin: '650px 0px 650px 0px', threshold: 0.01 });
      preloadObserver.observe(section);

      if (videos2022Wrap) {
        const mobileVideosObserver = new IntersectionObserver((entries) => {
          entries.forEach(entry => {
            isVideosMobileVisible = entry.isIntersecting;
            if (isMobileViewport()) {
              sync2022Videos(activeIndex === 0);
            }
          });
        }, { rootMargin: '300px 0px 300px 0px', threshold: 0.01 });
        mobileVideosObserver.observe(videos2022Wrap);
      }

      if (deck2023) {
        const mobileDeckObserver = new IntersectionObserver((entries) => {
          entries.forEach(entry => {
            isDeckMobileVisible = entry.isIntersecting;
            if (isMobileViewport()) {
              sync2023Deck(activeIndex === 1);
            }
          });
        }, { rootMargin: '250px 0px 250px 0px', threshold: 0.01 });
        mobileDeckObserver.observe(deck2023);
      }

      if (orbit2024) {
        const mobileOrbitObserver = new IntersectionObserver((entries) => {
          entries.forEach(entry => {
            isOrbitMobileVisible = entry.isIntersecting;
            if (isMobileViewport()) {
              sync2024Orbit(activeIndex === 2);
            }
          });
        }, { rootMargin: '300px 0px 300px 0px', threshold: 0.01 });
        mobileOrbitObserver.observe(orbit2024);
      }

      if (videos2025Wrap) {
        const mobile2025Observer = new IntersectionObserver((entries) => {
          entries.forEach(entry => {
            is2025MobileVisible = entry.isIntersecting;
            if (isMobileViewport()) {
              sync2025Videos(activeIndex === 3);
            }
          });
        }, { rootMargin: '300px 0px 300px 0px', threshold: 0.01 });
        mobile2025Observer.observe(videos2025Wrap);
      }

      if (stage2026) {
        const mobile2026Observer = new IntersectionObserver((entries) => {
          entries.forEach(entry => {
            is2026MobileVisible = entry.isIntersecting;
            if (isMobileViewport()) {
              sync2026Stage(activeIndex === 4);
            }
          });
        }, { rootMargin: '300px 0px 300px 0px', threshold: 0.01 });
        mobile2026Observer.observe(stage2026);
      }

      const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          isVisible = entry.isIntersecting;
          if (isVisible) {
            updateEvolution();
            startLoop();
            sync2022Videos(activeIndex === 0);
            sync2023Deck(activeIndex === 1);
            sync2024Orbit(activeIndex === 2);
            sync2025Videos(activeIndex === 3);
            sync2026Stage(activeIndex === 4);
          } else {
            videos2022.forEach(v => safePauseVideo(v));
            stopDeckCycle();
            orbitVideos.forEach(v => safePauseVideo(v));
            stopOrbit();
            videos2025.forEach(v => safePauseVideo(v));
            stop2026Orbit();
          }
        });
      }, { rootMargin: '200px 0px 200px 0px', threshold: 0.01 });

      observer.observe(section);
    } else {
      isVisible = true;
      startLoop();
    }

    window.addEventListener('scroll', updateEvolution, { passive: true });
    window.addEventListener('resize', () => {
      syncDeckMount();
      updateEvolution();
      renderLine();
      sync2023Deck(activeIndex === 1);
      sync2024Orbit(activeIndex === 2);
      sync2025Videos(activeIndex === 3);
      sync2026Stage(activeIndex === 4);
      renderOrbit();
      render2026Orbit();
    }, { passive: true });

    updateEvolution();
    currentLine = targetLine;
    renderLine();
  }

  // Event Listeners
  window.addEventListener('scroll', updateScrollState, { passive: true });
  window.addEventListener('resize', resizeCanvas, { passive: true });

  // Initialize safely so loader never gets blocked by an unexpected section error
  try {
    initScrollReveal();
    initEvolutionTimeline();
    initNaviSaviReelsGallery();
    initProductLaunchScrollStack();
    initSocialMediaPostersConveyor();
    resizeCanvas();
  } finally {
    preloadImages();
  }
})();
