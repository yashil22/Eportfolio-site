// script.js — Image enhancements: lazy loading, lightbox, fallbacks, keyboard, swipe
(() => {
  'use strict';

  document.addEventListener('DOMContentLoaded', () => {
    const imgs = Array.from(document.querySelectorAll('img'));
    if (!imgs.length) return;

    // Create lightbox elements
    const lightbox = createLightbox();
    const lbImg = lightbox.querySelector('.lb-img');
    const lbCaption = lightbox.querySelector('.lb-caption');
    const lbDownload = lightbox.querySelector('.lb-download');
    const lbClose = lightbox.querySelector('.lb-close');
    const lbPrev = lightbox.querySelector('.lb-prev');
    const lbNext = lightbox.querySelector('.lb-next');

    let currentIndex = 0;

    const imageData = imgs.map((img, i) => {
      // Add attributes and classes for progressive loading and enhancement
      img.loading = img.loading || 'lazy';
      img.classList.add('enhanced-image');
      img.dataset.index = i;

      if (!img.complete) img.classList.add('img-loading'); else img.classList.add('img-loaded');
      img.dataset.originalSrc = img.getAttribute('src') || img.src;

      img.addEventListener('load', () => {
        img.classList.remove('img-loading');
        img.classList.add('img-loaded');
      });

      img.addEventListener('error', () => {
        onImgError(img);
      });

      img.addEventListener('click', (e) => {
        e.preventDefault();
        openLightbox(i);
      });

      // Caption: prefer figcaption, then alt, then file name
      const fig = img.closest('figure');
      const caption = fig && fig.querySelector('figcaption') ? fig.querySelector('figcaption').textContent.trim() : (img.alt || getFileName(img.getAttribute('src')));

      return { src: img.getAttribute('src'), alt: img.alt || '', caption };
    });

    function getFileName(src) {
      if (!src) return '';
      const raw = src.split('/').pop().split('\\').pop();
      try { return decodeURIComponent(raw); } catch (e) { return raw; }
    }

    function openLightbox(index) {
      currentIndex = index;
      const data = imageData[currentIndex];
      lbImg.src = data.src || placeholderSVG();
      lbImg.alt = data.alt || '';
      lbCaption.textContent = data.caption || '';
      lbDownload.href = data.src || '';
      lbDownload.setAttribute('download', getFileName(data.src) || 'image');
      document.body.classList.add('lightbox-open');
      lightbox.classList.add('show');
      lightbox.setAttribute('aria-hidden', 'false');
      lbClose.focus();
      preload(currentIndex + 1);
      preload(currentIndex - 1);
    }

    function closeLightbox() {
      lightbox.classList.remove('show');
      lightbox.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('lightbox-open');
    }

    function showNext() { currentIndex = (currentIndex + 1) % imageData.length; openLightbox(currentIndex); }
    function showPrev() { currentIndex = (currentIndex - 1 + imageData.length) % imageData.length; openLightbox(currentIndex); }

    lbClose.addEventListener('click', closeLightbox);
    lbPrev.addEventListener('click', (e) => { e.stopPropagation(); showPrev(); });
    lbNext.addEventListener('click', (e) => { e.stopPropagation(); showNext(); });

    // Close when clicking outside content
    lightbox.addEventListener('click', (e) => { if (e.target === lightbox) closeLightbox(); });

    // Keyboard navigation
    document.addEventListener('keydown', (e) => {
      if (!lightbox.classList.contains('show')) return;
      if (e.key === 'Escape') closeLightbox();
      else if (e.key === 'ArrowRight') showNext();
      else if (e.key === 'ArrowLeft') showPrev();
    });

    // Touch swipe on mobile
    let touchStartX = 0;
    let touchEndX = 0;
    lbImg.addEventListener('touchstart', (e) => { touchStartX = e.changedTouches[0].screenX; }, { passive: true });
    lbImg.addEventListener('touchend', (e) => { touchEndX = e.changedTouches[0].screenX; handleGesture(); }, { passive: true });

    function handleGesture() {
      const diff = touchEndX - touchStartX;
      if (Math.abs(diff) > 40) { if (diff < 0) showNext(); else showPrev(); }
    }

    function preload(i) { if (i < 0 || i >= imageData.length) return; const p = new Image(); p.src = imageData[i].src; }

    function placeholderSVG() {
      const svg = "<svg xmlns='http://www.w3.org/2000/svg' width='900' height='560'><rect width='100%' height='100%' fill='#f3f4f6'/><text x='50%' y='50%' dominant-baseline='middle' text-anchor='middle' fill='#9ca3af' font-family='Segoe UI, Roboto, Arial' font-size='20'>Image not available</text></svg>";
      return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    }

    function createLightbox() {
      const lb = document.createElement('div');
      lb.className = 'lightbox';
      lb.setAttribute('aria-hidden', 'true');
      lb.innerHTML = `
        <div class="lb-inner" role="dialog" aria-modal="true">
          <button class="lb-close" aria-label="Close image (Esc)">×</button>
          <button class="lb-prev" aria-label="Previous image">‹</button>
          <img class="lb-img" src="" alt="">
          <button class="lb-next" aria-label="Next image">›</button>
          <div class="lb-caption"></div>
          <a class="lb-download" target="_blank" rel="noopener noreferrer">Download</a>
        </div>
      `;
      document.body.appendChild(lb);
      return lb;
    }

    /* Image fallback, progress animation helpers */
    function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }

    function animateProgressBar(bar, target, duration = 900) {
      bar.classList.add('loading');
      const label = bar.closest('.skill-item') && bar.closest('.skill-item').querySelector('.progress-value');
      const start = 0;
      const startTime = performance.now();
      function tick(now) {
        const elapsed = now - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const eased = easeOutCubic(progress);
        const value = Math.round(start + (target - start) * eased);
        bar.style.width = value + '%';
        if (label) label.textContent = value + '%';
        if (progress < 1) requestAnimationFrame(tick); else bar.classList.remove('loading');
      }
      requestAnimationFrame(tick);
    }

    function onImgError(img) {
      if (img.dataset._imgErrorHandled) return;
      img.dataset._imgErrorHandled = '1';
      console.warn('Image failed to load:', img.getAttribute('src') || img.src);
      attemptAlternativeExt(img).then(found => {
        if (!found) {
          img.src = placeholderSVG();
          const fig = img.closest('figure');
          if (fig && !fig.querySelector('.image-overlay')) {
            const overlay = document.createElement('div');
            overlay.className = 'image-overlay';
            overlay.innerHTML = '<div class="overlay-inner"><p>Image not available</p><button class="image-reload">Try reload</button></div>';
            overlay.querySelector('.image-reload').addEventListener('click', () => {
              const orig = img.dataset.originalSrc || img.getAttribute('src') || img.src;
              img.src = orig.split('?')[0] + '?_=' + Date.now();
              fig.classList.remove('image-missing');
              overlay.remove();
              img.dataset._imgErrorHandled = '';
            });
            fig.appendChild(overlay);
            fig.classList.add('image-missing');
          }
        }
      });
    }

    function attemptAlternativeExt(img) {
      return new Promise((resolve) => {
        const srcAttr = img.getAttribute('src') || img.src || '';
        let base;
        try {
          const u = new URL(srcAttr, location.href);
          base = u.pathname.replace(/\.[^.\/\\?#]+(\?.*)?$/, '');
        } catch (e) {
          base = srcAttr.replace(/\.[^.\/\\?#]+(\?.*)?$/, '');
        }
        const exts = ['jpeg','jpg','png','webp','gif'];
        let i = 0;
        function tryNext(){
          if (i >= exts.length) return resolve(false);
          const candidate = base + '.' + exts[i++];
          const candidateHref = (()=>{ try { return new URL(candidate, location.href).href; } catch(e){ return candidate; } })();
          const test = new Image();
          let done = false;
          const t = setTimeout(()=>{ if(!done){ done = true; resolve(false); } }, 1400);
          test.onload = () => { if(!done){ done = true; clearTimeout(t); img.src = candidateHref; resolve(true); } };
          test.onerror = () => { if(!done){ done = true; clearTimeout(t); tryNext(); } };
          test.src = candidateHref;
        }
        tryNext();
      });
    }

    // Additional UI enhancements: mobile nav toggle, reveal animations, header shadow
    (function uiEnhancements(){
      const navToggle = document.getElementById('nav-toggle');
      const headerEl = document.querySelector('header');

      if (navToggle) {
        navToggle.addEventListener('click', () => {
          document.body.classList.toggle('nav-open');
          navToggle.classList.toggle('open');
        });

        // Close nav when a link is clicked
        document.querySelectorAll('nav.primary-nav a').forEach(a => a.addEventListener('click', () => document.body.classList.remove('nav-open')));
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape') document.body.classList.remove('nav-open'); });
      }

      // Header elevation on scroll
      function updateHeaderOnScroll(){ if (!headerEl) return; if (window.scrollY > 12) headerEl.classList.add('scrolled'); else headerEl.classList.remove('scrolled'); }
      updateHeaderOnScroll();
      window.addEventListener('scroll', updateHeaderOnScroll, { passive: true });

      // Reveal on scroll for sections and cards
      const revealEls = document.querySelectorAll('section, .card, .gallery figure, .profile-intro');
      if (window.IntersectionObserver && revealEls.length) {
        const io = new IntersectionObserver((entries, obs) => {
          entries.forEach(entry => {
            if (entry.isIntersecting) {
              entry.target.classList.add('in-view');

              // Animate progress bars found inside this revealed container
              const progressBars = entry.target.querySelectorAll('.progress[data-value]');
              progressBars.forEach((bar, i) => {
                const val = parseInt(bar.dataset.value, 10) || 0;
                setTimeout(() => { animateProgressBar(bar, val, 900 + i * 80); }, i * 120);
              });

              obs.unobserve(entry.target);
            }
          });
        }, { threshold: 0.12 });
        revealEls.forEach(el => io.observe(el));
      } else {
        revealEls.forEach(el => el.classList.add('in-view'));
        // If no IntersectionObserver, animate all progress bars now
        document.querySelectorAll('.progress[data-value]').forEach((bar, idx) => {
          const v = parseInt(bar.dataset.value, 10) || 0; animateProgressBar(bar, v, 900 + idx * 60);
        });
      }
    })();
  });
})();
