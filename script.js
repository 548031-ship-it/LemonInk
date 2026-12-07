/* ==========================================================================
   LEMON INK® — script.js
   1 Mobile menu · 2 Portfolio filters · 3 Portfolio lightbox
   4 Booking: artist preselect · 5 Booking: reference images · 6 Booking: submit
   Every block checks that its elements exist, so one file works on all pages.
   ========================================================================== */

(() => {
  'use strict';

  const $  = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const pad2 = (n) => String(n).padStart(2, '0');

  /* 1 — MOBILE MENU ------------------------------------------------------ */
  const nav = $('.nav');
  const navToggle = $('.nav__toggle');

  if (nav && navToggle) {
    const setNav = (open) => {
      nav.classList.toggle('is-open', open);
      navToggle.setAttribute('aria-expanded', String(open));
      navToggle.textContent = open ? 'Close' : 'Menu';
    };

    navToggle.addEventListener('click', () => setNav(!nav.classList.contains('is-open')));

    // Close after choosing a link (also needed for the "Contact" jump to the footer)
    $$('.nav__list a').forEach((a) => a.addEventListener('click', () => setNav(false)));

    // Close with Escape, or when the window grows back to desktop width
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) {
        setNav(false);
        navToggle.focus();
      }
    });
    window.matchMedia('(min-width: 861px)').addEventListener('change', (e) => {
      if (e.matches) setNav(false);
    });
  }

  /* 2 — PORTFOLIO FILTERS ------------------------------------------------ */
  const pieces = $$('.piece');
  const filters = $$('.filter');
  const countEl = $('#gallery-count');

  const visiblePieces = () => pieces.filter((p) => !p.hidden);

  if (pieces.length && filters.length) {
    const applyFilter = (value) => {
      pieces.forEach((p) => {
        p.hidden = !(value === 'all' || p.dataset.category === value);
      });
      filters.forEach((f) => {
        const active = f.dataset.filter === value;
        f.classList.toggle('is-active', active);
        f.setAttribute('aria-pressed', String(active));
      });
      if (countEl) countEl.textContent = pad2(visiblePieces().length);
    };

    filters.forEach((f) => f.addEventListener('click', () => applyFilter(f.dataset.filter)));
    applyFilter('all');
  }

  /* 3 — PORTFOLIO LIGHTBOX ----------------------------------------------- */
  const lightbox = $('#lightbox');

  if (lightbox && pieces.length) {
    const els = {
      image: $('#lightbox-image'),
      title: $('#lightbox-title'),
      style: $('#lightbox-style'),
      desc: $('#lightbox-description'),
      artist: $('#lightbox-artist'),
      placement: $('#lightbox-placement'),
      healed: $('#lightbox-healed'),
      index: $('#lightbox-index'),
      total: $('#lightbox-total'),
      close: $('#lightbox-close'),
      prev: $('#lightbox-prev'),
      next: $('#lightbox-next'),
    };

    let current = 0;        // index within the currently visible pieces
    let lastFocused = null; // element to return focus to on close

    const render = () => {
      const list = visiblePieces();
      if (!list.length) return;
      current = (current + list.length) % list.length;
      const d = list[current].dataset;

      els.image.src = d.image;
      els.image.alt = `${d.title}, ${d.style} tattoo by ${d.artist}`;
      els.title.textContent = d.title;
      els.style.textContent = d.style;
      els.desc.textContent = d.description;
      els.artist.textContent = d.artist;
      els.placement.textContent = d.placement;
      els.healed.textContent = d.healed;
      els.index.textContent = pad2(current + 1);
      els.total.textContent = pad2(list.length);

      // Hide the arrows when there is nothing to move to
      const single = list.length < 2;
      els.prev.hidden = single;
      els.next.hidden = single;
    };

    const open = (piece) => {
      lastFocused = document.activeElement;
      current = Math.max(0, visiblePieces().indexOf(piece));
      render();
      lightbox.hidden = false;
      document.body.style.overflow = 'hidden';
      els.close.focus();
    };

    const close = () => {
      lightbox.hidden = true;
      document.body.style.overflow = '';
      if (lastFocused) lastFocused.focus();
    };

    const go = (step) => { current += step; render(); };

    pieces.forEach((p) => {
      const btn = $('.piece__button', p);
      if (btn) btn.addEventListener('click', () => open(p));
    });

    els.close.addEventListener('click', close);
    els.prev.addEventListener('click', () => go(-1));
    els.next.addEventListener('click', () => go(1));

    // Click on the dark backdrop closes it
    lightbox.addEventListener('click', (e) => { if (e.target === lightbox) close(); });

    document.addEventListener('keydown', (e) => {
      if (lightbox.hidden) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowLeft') go(-1);
      if (e.key === 'ArrowRight') go(1);

      // Keep Tab inside the dialog
      if (e.key === 'Tab') {
        const focusable = $$('button:not([hidden])', lightbox);
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
  }

  /* 4 — BOOKING: PRESELECT ARTIST FROM ?artist=... ----------------------- */
  const form = $('#booking-form');

  if (form) {
    const artistSelect = $('#artist', form);
    const wanted = new URLSearchParams(window.location.search).get('artist');
    if (artistSelect && wanted) {
      const match = Array.from(artistSelect.options).find((o) => o.value === wanted);
      if (match) artistSelect.value = wanted;
    }
  }

  /* 5 — BOOKING: REFERENCE IMAGES ---------------------------------------- */
  const dropzone = $('#dropzone');
  const fileInput = $('#references');
  const fileList = $('#file-list');
  const statusEl = $('#form-status');

  const MAX_FILES = 5;
  const MAX_BYTES = 10 * 1024 * 1024;
  const ALLOWED = ['image/jpeg', 'image/png', 'image/webp'];

  const showStatus = (msg) => { if (statusEl) statusEl.textContent = msg; };
  const fmtSize = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

  if (dropzone && fileInput && fileList) {
    let files = [];

    const sync = () => {
      // Push our validated list back into the real <input>
      const dt = new DataTransfer();
      files.forEach((f) => dt.items.add(f));
      fileInput.files = dt.files;

      fileList.innerHTML = '';
      files.forEach((file, i) => {
        const li = document.createElement('li');
        const name = document.createElement('span');
        name.textContent = `${file.name} · ${fmtSize(file.size)}`;
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.textContent = 'Remove';
        remove.setAttribute('aria-label', `Remove ${file.name}`);
        remove.addEventListener('click', () => { files.splice(i, 1); sync(); });
        li.append(name, remove);
        fileList.append(li);
      });
    };

    const addFiles = (incoming) => {
      const problems = [];
      Array.from(incoming).forEach((f) => {
        if (!ALLOWED.includes(f.type)) return problems.push(`${f.name} isn’t a JPG, PNG or WEBP.`);
        if (f.size > MAX_BYTES) return problems.push(`${f.name} is over 10 MB.`);
        if (files.some((x) => x.name === f.name && x.size === f.size)) return;
        if (files.length >= MAX_FILES) return problems.push(`You can add up to ${MAX_FILES} images.`);
        files.push(f);
      });
      sync();
      showStatus([...new Set(problems)].join(' '));
    };

    fileInput.addEventListener('change', () => addFiles(fileInput.files));

    ['dragenter', 'dragover'].forEach((ev) =>
      dropzone.addEventListener(ev, (e) => { e.preventDefault(); dropzone.classList.add('is-dragover'); })
    );
    ['dragleave', 'drop'].forEach((ev) =>
      dropzone.addEventListener(ev, () => dropzone.classList.remove('is-dragover'))
    );
    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      if (e.dataTransfer && e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
    });

    if (form) form.addEventListener('reset', () => { files = []; sync(); showStatus(''); });
  }

  /* 6 — BOOKING: SUBMIT -------------------------------------------------- */
  if (form) {
    const submitBtn = $('button[type="submit"]', form);

    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }

      const action = form.getAttribute('action');

      // No real endpoint set yet: show the confirmation so the flow can be tested
      if (!action || action === '#') {
        showStatus('Thank you! Your request is in. We’ll be in touch within 2 working days.');
        form.reset();
        return;
      }

      // Real endpoint: send as multipart form data
      try {
        submitBtn.disabled = true;
        showStatus('Sending…');
        const res = await fetch(action, { method: 'POST', body: new FormData(form) });
        if (!res.ok) throw new Error(res.statusText);
        showStatus('Thank you! Your request is in. We’ll be in touch within 2 working days.');
        form.reset();
      } catch (err) {
        showStatus('Something went wrong. Please try again, or email hello@lemonink.studio.');
      } finally {
        submitBtn.disabled = false;
      }
    });
  }
})();
