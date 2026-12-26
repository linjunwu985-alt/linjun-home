/* ============================================================
   吴林骏 · 个人网站交互（原生 JS，无依赖）
   所有交互均为渐进增强：关闭 JS 时页面内容完整可读
   ============================================================ */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pad2 = (n) => String(n).padStart(2, '0');

  // 把高频事件（滚动）合并到每帧只执行一次
  const raf = (fn) => {
    let ticking = false;
    return (...args) => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        fn(...args);
      });
    };
  };

  const inView = (el, threshold, callback) => {
    if (!('IntersectionObserver' in window)) return;
    new IntersectionObserver(([entry]) => callback(entry.isIntersecting), { threshold }).observe(el);
  };

  /* ---------- 首屏：雾景与模式切换 ---------- */
  function initHero() {
    const hero = $('[data-hero]');
    if (!hero) return;

    const mist = $('[data-mist]', hero);
    const title = $('[data-headline]', hero);
    const intro = $('[data-intro]', hero);
    const layers = new Map($$('.mist__layer', hero).map((el) => [el.dataset.mood, el]));
    const chips = $$('.chip', hero);
    const defaultMood = 'dawn';
    const defaultHeadline = title.textContent.trim();
    const defaultIntro = intro.textContent.trim();
    let active = null;
    let introTimer = 0;

    const segmenter = typeof Intl.Segmenter === 'function'
      ? new Intl.Segmenter('zh', { granularity: 'grapheme' })
      : null;

    // 标题拆成单字 span，由 CSS 逐字揭示
    const renderTitle = (text) => {
      const parts = segmenter
        ? Array.from(segmenter.segment(text), (s) => s.segment)
        : Array.from(text);
      const frag = document.createDocumentFragment();
      parts.forEach((ch, i) => {
        const span = document.createElement('span');
        span.className = 'ch';
        span.style.setProperty('--i', i);
        span.textContent = ch;
        frag.append(span);
      });
      title.replaceChildren(frag);
      title.dataset.revealing = '';
    };

    // 介绍文字先淡出，再换内容
    const swapIntro = (text) => {
      clearTimeout(introTimer);
      intro.classList.add('is-swapping');
      introTimer = setTimeout(() => {
        intro.textContent = text;
        intro.classList.remove('is-swapping');
      }, 180);
    };

    const setMode = (chip) => {
      active = chip;
      // data-mood / data-headline / data-intro 都写在标签内的按钮上
      const card = chip ? $('.chip__card', chip) : null;
      const mood = card ? card.dataset.mood : defaultMood;
      layers.forEach((el, name) => el.classList.toggle('is-active', name === mood));
      chips.forEach((c) => {
        c.classList.toggle('is-active', c === chip);
        $('.chip__card', c).setAttribute('aria-pressed', String(c === chip));
      });
      renderTitle(card ? card.dataset.headline : defaultHeadline);
      swapIntro(card ? card.dataset.intro : defaultIntro);
    };

    chips.forEach((chip) => {
      const card = $('.chip__card', chip);
      card.addEventListener('click', () => setMode(active === chip ? null : chip));
      $('.chip__close', chip).addEventListener('click', () => {
        setMode(null);
        card.focus();
      });
    });

    // 雾景随鼠标轻轻偏移（触屏与「减少动态效果」时关闭）
    if (mist && !reduceMotion.matches) {
      let tx = 0;
      let ty = 0;
      let cx = 0;
      let cy = 0;
      let frame = 0;
      const loop = () => {
        cx += (tx - cx) * 0.06;
        cy += (ty - cy) * 0.06;
        mist.style.setProperty('--mx', `${cx.toFixed(2)}px`);
        mist.style.setProperty('--my', `${cy.toFixed(2)}px`);
        frame = Math.abs(tx - cx) + Math.abs(ty - cy) > 0.05 ? requestAnimationFrame(loop) : 0;
      };
      const kick = () => { if (!frame) frame = requestAnimationFrame(loop); };
      hero.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        const r = hero.getBoundingClientRect();
        tx = ((e.clientX - r.left) / r.width - 0.5) * 14;
        ty = ((e.clientY - r.top) / r.height - 0.5) * 10;
        kick();
      });
      hero.addEventListener('pointerleave', () => { tx = 0; ty = 0; kick(); });
    }
  }

  /* ---------- 光尘粒子层（首屏 / 过场） ---------- */
  function initParticles() {
    const canvases = $$('canvas[data-particles]');
    if (!canvases.length) return;

    canvases.forEach((canvas) => {
      const host = canvas.parentElement;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const count = Number(canvas.dataset.count) || 28;
      const reduce = reduceMotion.matches;
      const rand = (a, b) => a + Math.random() * (b - a);
      const pointer = { x: -9999, y: -9999 };
      let w = 0;
      let h = 0;
      let dpr = 1;
      let parts = [];
      let frame = 0;
      let running = false;
      let visible = true;
      let last = 0;

      const make = () => {
        parts = Array.from({ length: count }, () => ({
          x: Math.random(),
          y: Math.random(),
          r: rand(1.3, 4.4),
          a: rand(0.16, 0.52),
          vx: rand(-0.005, 0.005),
          vy: rand(0.004, 0.013),
          ph: rand(0, Math.PI * 2),
          sp: rand(0.5, 1.2),
        }));
      };

      const resize = () => {
        const r = host.getBoundingClientRect();
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        w = Math.max(1, Math.round(r.width));
        h = Math.max(1, Math.round(r.height));
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };

      const paint = (now, dt) => {
        ctx.clearRect(0, 0, w, h);
        for (const p of parts) {
          if (dt > 0) {
            p.x += (p.vx * dt) / 1000;
            p.y -= (p.vy * dt) / 1000;
            if (p.y < -0.06) { p.y = 1.06; p.x = Math.random(); }
            if (p.x < -0.06) p.x = 1.06;
            else if (p.x > 1.06) p.x = -0.06;
          }
          const sx = p.x * w + Math.sin(now * 0.0004 * p.sp + p.ph) * 16;
          const sy = p.y * h;
          const dx = sx - pointer.x;
          const dy = sy - pointer.y;
          const d2 = dx * dx + dy * dy;
          let ox = 0;
          let oy = 0;
          if (d2 < 150 * 150) {
            const f = (1 - d2 / 22500) * 26;
            const d = Math.sqrt(d2) || 1;
            ox = (dx / d) * f;
            oy = (dy / d) * f;
          }
          const x = sx + ox;
          const y = sy + oy;
          const alpha = p.a * (0.72 + 0.28 * Math.sin(now * 0.0011 * p.sp + p.ph));
          const rad = p.r * 3.4;
          const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
          g.addColorStop(0, `rgba(255,255,255,${alpha.toFixed(3)})`);
          g.addColorStop(0.42, `rgba(255,255,255,${(alpha * 0.42).toFixed(3)})`);
          g.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(x, y, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      };

      const loop = (now) => {
        const dt = last ? Math.min(48, now - last) : 16;
        last = now;
        paint(now, dt);
        frame = running ? requestAnimationFrame(loop) : 0;
      };
      const start = () => {
        if (running || reduce || !visible || document.hidden) return;
        running = true;
        last = 0;
        frame = requestAnimationFrame(loop);
      };
      const stop = () => {
        running = false;
        cancelAnimationFrame(frame);
        frame = 0;
      };

      make();
      resize();
      paint(0, 0);                      // 先画一帧静态画面（「减少动态效果」时保持静止）

      if (!reduce) {
        host.addEventListener('pointermove', (e) => {
          if (e.pointerType !== 'mouse') return;
          const r = host.getBoundingClientRect();
          pointer.x = e.clientX - r.left;
          pointer.y = e.clientY - r.top;
        });
        host.addEventListener('pointerleave', () => { pointer.x = -9999; pointer.y = -9999; });
        inView(host, 0.02, (seen) => {
          visible = seen;
          if (seen) start(); else stop();
        });
        document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else start(); });
        if ('ResizeObserver' in window) {
          new ResizeObserver(() => { resize(); paint(0, 0); }).observe(host);
        } else {
          window.addEventListener('resize', raf(() => { resize(); paint(0, 0); }));
        }
        // 字体与图片加载完成后布局可能微调，再校准一次
        window.addEventListener('load', () => { resize(); paint(0, 0); });
      }
    });
  }

  /* ---------- 面板里的当地时间 ---------- */
  function initClock() {
    const el = $('[data-clock]');
    if (!el) return;
    let format;
    try {
      format = new Intl.DateTimeFormat('zh-CN', {
        hour: '2-digit', minute: '2-digit', hour12: false, timeZone: el.dataset.tz,
      });
    } catch {
      format = new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });
    }
    const tick = () => {
      const now = new Date();
      el.textContent = format.format(now);
      el.dateTime = now.toISOString();
    };
    tick();
    setInterval(tick, 15000);
  }

  /* ---------- 滚动进度条、回到顶部、时间线进度、过场视差 ---------- */
  function initScrollUi() {
    const root = document.documentElement;
    const toTop = $('[data-to-top]');
    const timeline = $('[data-timeline]');
    const band = $('[data-band]');
    const bandMist = band ? $('.mist', band) : null;

    const update = () => {
      const max = root.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      root.style.setProperty('--progress', p.toFixed(4));

      if (toTop) toTop.classList.toggle('is-visible', window.scrollY > 560);

      if (timeline) {
        const r = timeline.getBoundingClientRect();
        const vh = window.innerHeight;
        const tp = Math.min(1, Math.max(0, (vh * 0.72 - r.top) / (r.height * 0.92 || 1)));
        timeline.style.setProperty('--tl', `${(tp * 100).toFixed(1)}%`);
      }

      if (band && bandMist && !reduceMotion.matches) {
        const r = band.getBoundingClientRect();
        const bp = (r.top + r.height / 2 - window.innerHeight / 2) / (window.innerHeight / 2 + r.height / 2);
        bandMist.style.setProperty('--py', (bp * -40).toFixed(1));
      }
    };
    update();
    window.addEventListener('scroll', raf(update), { passive: true });
    window.addEventListener('resize', raf(update));
  }

  /* ---------- 滚动揭示 ---------- */
  function initReveal() {
    const els = $$('.reveal');
    if (!els.length) return;
    if (reduceMotion.matches || !('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('is-in'));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        io.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    els.forEach((el) => io.observe(el));
  }

  /* ---------- 一句话介绍：随滚动逐词点亮 ---------- */
  function initStatement() {
    const el = $('[data-statement]');
    if (!el) return;

    const segmenter = typeof Intl.Segmenter === 'function'
      ? new Intl.Segmenter('zh', { granularity: 'word' })
      : null;
    let count = 0;

    const wrap = (node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        const parts = segmenter
          ? Array.from(segmenter.segment(node.textContent), (s) => s.segment)
          : node.textContent.split(/(\s+)/);
        const frag = document.createDocumentFragment();
        parts.forEach((part) => {
          if (!part.trim()) { frag.append(part); return; }
          const span = document.createElement('span');
          span.className = 'w';
          span.style.setProperty('--i', count++);
          span.textContent = part;
          frag.append(span);
        });
        node.replaceWith(frag);
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        [...node.childNodes].forEach(wrap);
      }
    };
    [...el.childNodes].forEach(wrap);

    if (reduceMotion.matches) { el.style.setProperty('--p', count); return; }

    const update = () => {
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const progress = Math.min(1, Math.max(0, (vh * 0.88 - r.top) / (vh * 0.4 + r.height * 0.3)));
      el.style.setProperty('--p', (progress * count).toFixed(2));
    };
    update();
    window.addEventListener('scroll', raf(update), { passive: true });
    window.addEventListener('resize', raf(update));
  }

  /* ---------- 数字滚动 ---------- */
  function initCounters() {
    const els = $$('span[data-count]');
    if (!els.length || !('IntersectionObserver' in window)) return;

    const run = (el) => {
      const target = Number(el.dataset.count) || 0;
      const suffix = el.dataset.suffix || '';
      // 减少动效或页面在后台时直接显示最终值，避免停在 0
      if (reduceMotion.matches || document.hidden) { el.textContent = target + suffix; return; }
      const start = performance.now();
      const duration = 1400;
      const frame = (now) => {
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        el.textContent = Math.round(eased * target) + suffix;
        if (t < 1) requestAnimationFrame(frame);
      };
      el.textContent = '0' + suffix;
      requestAnimationFrame(frame);
      // 兜底：即使动画被浏览器节流，也保证最终显示目标值
      setTimeout(() => { el.textContent = target + suffix; }, duration + 400);
    };

    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        io.unobserve(entry.target);
        if (document.hidden) entry.target.textContent = (Number(entry.target.dataset.count) || 0) + (entry.target.dataset.suffix || '');
        else run(entry.target);
      });
    }, { threshold: 0.6 });
    els.forEach((el) => io.observe(el));
  }

  /* ---------- 工作方式：步骤轮播 ---------- */
  function initSteps() {
    const root = $('[data-steps]');
    if (!root) return;
    const steps = $$('.step', root);
    const panels = $$('.stage__panel', root);
    let index = 0;
    let timer = 0;
    let visible = false;
    let paused = false;

    const apply = (next) => {
      index = (next + steps.length) % steps.length;
      steps.forEach((step, k) => {
        step.classList.toggle('is-active', k === index);
        $('button', step).setAttribute('aria-expanded', String(k === index));
      });
      panels.forEach((panel, k) => panel.classList.toggle('is-active', k === index));
    };
    const play = () => {
      clearInterval(timer);
      timer = 0;
      if (reduceMotion.matches || !visible || paused) return;
      timer = setInterval(() => apply(index + 1), 4800);
    };

    steps.forEach((step, k) => {
      $('button', step).addEventListener('click', () => { apply(k); play(); });
    });
    const setPaused = (value) => { paused = value; play(); };
    root.addEventListener('pointerenter', () => setPaused(true));
    root.addEventListener('pointerleave', () => setPaused(false));
    root.addEventListener('focusin', () => setPaused(true));
    root.addEventListener('focusout', (e) => { if (!root.contains(e.relatedTarget)) setPaused(false); });

    inView(root, 0.3, (seen) => { visible = seen; play(); });
  }

  /* ---------- 精选作品：分类、叠放卡片、倾斜、点击置顶 ---------- */
  function initDeck() {
    const deck = $('[data-deck]');
    if (!deck) return;
    const cards = $$('.card', deck);
    const cats = $$('[data-cat-filter]');
    const counter = $('[data-deck-count]');
    const scope = deck.parentElement;
    let visible = cards;
    let offset = 0;
    let timer = 0;
    let seen = false;
    let paused = false;

    const place = () => {
      cards.forEach((card, k) => {
        if (!visible.includes(card)) { card.classList.remove('is-front', 'is-mid', 'is-back'); return; }
        const slot = (k - offset + visible.length) % visible.length;
        card.classList.toggle('is-front', slot === 0);
        card.classList.toggle('is-mid', slot === 1);
        card.classList.toggle('is-back', slot === 2);
        card.style.setProperty('--slot', slot);
        card.style.zIndex = String(visible.length - slot);
      });
      if (counter) counter.textContent = `${pad2(offset + 1)} / ${pad2(visible.length)}`;
    };
    const go = (dir) => {
      offset = (offset + dir + visible.length) % visible.length;
      place();
    };
    const resetTilt = () => {
      deck.style.setProperty('--ry', '0deg');
      deck.style.setProperty('--rx', '0deg');
    };
    const play = () => {
      clearInterval(timer);
      timer = 0;
      if (reduceMotion.matches || !seen || paused || visible.length < 2) return;
      timer = setInterval(() => go(1), 4200);
    };
    const filter = (cat) => {
      visible = cards.filter((card) => cat === 'all' || card.dataset.cat === cat);
      cards.forEach((card) => { card.hidden = !visible.includes(card); });
      offset = 0;
      place();
      if (!reduceMotion.matches) {
        // 换分类时让卡片依次滑入
        visible.forEach((card) => {
          card.classList.remove('is-entering');
          void card.offsetWidth;
          card.classList.add('is-entering');
        });
      }
      play();
    };

    cats.forEach((btn) => {
      btn.addEventListener('click', () => {
        cats.forEach((b) => {
          b.classList.toggle('is-active', b === btn);
          b.setAttribute('aria-pressed', String(b === btn));
        });
        filter(btn.dataset.catFilter);
      });
    });
    $('[data-deck-next]', scope)?.addEventListener('click', () => { go(1); play(); });
    $('[data-deck-prev]', scope)?.addEventListener('click', () => { go(-1); play(); });

    // 点侧边的卡片，把它转到最前面（最前面的卡片照常打开链接）
    deck.addEventListener('click', (e) => {
      const card = e.target.closest('.card');
      if (!card || !visible.includes(card)) return;
      const idx = visible.indexOf(card);
      if (idx === offset) return;
      e.preventDefault();
      offset = idx;
      place();
      play();
    });

    // 指针倾斜：让整叠卡片朝向鼠标
    deck.addEventListener('pointermove', (e) => {
      if (reduceMotion.matches || e.pointerType !== 'mouse') return;
      const r = deck.getBoundingClientRect();
      const nx = (e.clientX - r.left) / r.width - 0.5;
      const ny = (e.clientY - r.top) / r.height - 0.5;
      deck.style.setProperty('--ry', (nx * 7).toFixed(2) + 'deg');
      deck.style.setProperty('--rx', (ny * -5).toFixed(2) + 'deg');
    });
    deck.addEventListener('pointerleave', resetTilt);

    const setPaused = (value) => { paused = value; play(); };
    deck.addEventListener('pointerenter', () => setPaused(true));
    deck.addEventListener('pointerleave', () => setPaused(false));
    deck.addEventListener('focusin', () => setPaused(true));
    deck.addEventListener('focusout', (e) => { if (!deck.contains(e.relatedTarget)) setPaused(false); });

    inView(deck, 0.3, (yes) => { seen = yes; play(); });
    place();
  }

  /* ---------- 导航：滚动状态、移动端菜单、当前分区 ---------- */
  function initNav() {
    const nav = $('[data-nav]');
    if (!nav) return;
    const toggle = $('[data-nav-toggle]', nav);
    const menu = $('[data-nav-menu]', nav);

    const onScroll = () => nav.classList.toggle('is-scrolled', window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', raf(onScroll), { passive: true });

    const close = () => {
      nav.classList.remove('is-open');
      toggle?.setAttribute('aria-expanded', 'false');
      toggle?.setAttribute('aria-label', '打开菜单');
    };
    toggle?.addEventListener('click', () => {
      const open = nav.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? '关闭菜单' : '打开菜单');
    });
    menu?.addEventListener('click', (e) => { if (e.target.closest('a')) close(); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) { close(); toggle?.focus(); }
    });
    document.addEventListener('click', (e) => { if (!nav.contains(e.target)) close(); });
    window.matchMedia('(min-width: 901px)').addEventListener('change', close);

    // 当前所在的分区
    const links = $$('.nav__link[href^="#"]', nav);
    const byId = new Map(links.map((link) => [link.getAttribute('href').slice(1), link]));
    const sections = [...byId.keys()].map((id) => document.getElementById(id)).filter(Boolean);
    if ('IntersectionObserver' in window && sections.length) {
      const spy = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          links.forEach((link) => link.removeAttribute('aria-current'));
          byId.get(entry.target.id)?.setAttribute('aria-current', 'true');
        });
      }, { rootMargin: '-40% 0px -55% 0px' });
      sections.forEach((section) => spy.observe(section));
    }
  }

  const ready = () => {
    initHero();
    initParticles();
    initClock();
    initScrollUi();
    initReveal();
    initStatement();
    initCounters();
    initSteps();
    initDeck();
    initNav();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready);
  else ready();
})();
