/* ============================================================
   ENGIE Annual Picnic — registration portal
   Form → /api/register     Live table ← /api/registrations
   ============================================================ */

(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const C = CONFIG;

  const FIELD_IDS = ['empId', 'name', 'mobile', 'gender', 'route', 'pickup', 'food', 'shift', 'days'];
  const POLL_MS = 30000;

  let registrations = [];
  let total = 0;
  let activeFilter = 'All';
  let adminKey = '';          // memory only — gone on refresh
  let isAdmin = false;
  let highlightId = null;
  let loadedOnce = false;
  let pollTimer;

  /* ---------------- helpers ---------------- */

  const escapeHTML = value =>
    String(value ?? '').replace(/[&<>"']/g, ch => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
    ));

  const initials = name =>
    String(name).trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase() || '?';

  const hue = value =>
    [...String(value)].reduce((sum, ch) => sum + ch.charCodeAt(0) * 7, 0) % 360;

  function formatTime(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value ?? '');
    return date.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  }

  function toast(message, isError = false) {
    const el = $('toast');
    el.textContent = message;
    el.className = 'toast show' + (isError ? ' err' : '');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => { el.className = 'toast'; }, 4200);
  }

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------- static content from config ---------------- */

  document.title = `${C.event.name} · Registration`;
  $('year').textContent = C.event.year || '';
  $('passDate').textContent = C.event.date || 'TBA';
  $('passRoutes').textContent = C.routes.join(' · ');
  if (C.event.departure) $('passDeparture').textContent = C.event.departure;

  $('meta').innerHTML = [
    C.event.date  && ['i-calendar', C.event.date],
    C.event.venue && ['i-pin', C.event.venue],
    ['i-bus', `${C.routes.join(' · ')} routes`]
  ].filter(Boolean).map(([icon, text]) => `
    <span><svg class="ico" viewBox="0 0 24 24"><use href="#${icon}"></use></svg>${escapeHTML(text)}</span>
  `).join('');

  $('l1').textContent = $('h1').textContent = C.extra1.label;
  $('l2').textContent = $('h2').textContent = C.extra2.label;

  /* ---------------- form: dropdowns & progress ---------------- */

  function fill(id, values, placeholder) {
    const select = $(id);
    select.replaceChildren();

    const first = document.createElement('option');
    first.value = '';
    first.textContent = placeholder;
    first.disabled = true;
    first.selected = true;
    select.appendChild(first);

    values.forEach(value => {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = value;
      select.appendChild(option);
    });
  }

  fill('gender', C.gender, 'Select gender');
  fill('route', C.routes, 'Select route');
  fill('food', C.food, 'Select food');
  fill('shift', C.extra1.options, `Select ${C.extra1.label.toLowerCase()}`);
  fill('days', C.extra2.options, `Select ${C.extra2.label.toLowerCase()}`);

  function updateProgress() {
    const done = FIELD_IDS.filter(id => $(id).value.trim()).length;
    $('progLabel').textContent = `${done} of ${FIELD_IDS.length} complete`;
    $('progBar').style.width = `${(done / FIELD_IDS.length) * 100}%`;
  }

  function updatePickupOptions() {
    const route = $('route').value;
    const options = C.pickupsByRoute[route] || [];
    fill('pickup', options, route ? 'Select pickup point' : 'Select a route first');
    $('pickup').disabled = options.length === 0;
    clearBad('pickup');
    updateProgress();
  }

  function markBad(id) {
    $(id).closest('.input').classList.add('bad');
    $(id).setAttribute('aria-invalid', 'true');
  }

  function clearBad(id) {
    $(id).closest('.input').classList.remove('bad');
    $(id).removeAttribute('aria-invalid');
  }

  $('route').addEventListener('change', updatePickupOptions);

  FIELD_IDS.forEach(id => {
    const el = $(id);
    const onEdit = () => { clearBad(id); updateProgress(); };
    el.addEventListener('input', onEdit);
    el.addEventListener('change', onEdit);
  });

  $('mobile').addEventListener('input', e => {
    e.target.value = e.target.value.replace(/\D/g, '').slice(0, 10);
  });

  updatePickupOptions();

  /* ---------------- stats ---------------- */

  const STAT_COLORS = ['#22d3ee', '#4f8cff', '#ffc247', '#34d399', '#ff6b81', '#8b7cff'];

  function statItems() {
    return [
      { label: 'Total registered', value: total },
      ...C.routes.map(route => ({
        label: `${route} route`,
        value: registrations.filter(r => r.route === route).length
      })),
      ...C.food.map(food => ({
        label: `${food} meals`,
        value: registrations.filter(r => r.food === food).length
      }))
    ];
  }

  function renderStats(loading = false) {
    const items = loading
      ? [{ label: 'Total registered' }, ...C.routes.map(r => ({ label: `${r} route` })), ...C.food.map(f => ({ label: `${f} meals` }))]
      : statItems();

    $('stats').innerHTML = items.map((item, i) => `
      <div class="stat${loading ? ' is-loading' : ''}" style="--c:${STAT_COLORS[i % STAT_COLORS.length]}">
        <b>${loading ? '' : item.value}</b>
        <span>${escapeHTML(item.label)}</span>
      </div>
    `).join('');
  }

  /* ---------------- table ---------------- */

  function setEmpty({ title, text, error = false, retry = false }) {
    const box = $('empty');
    box.classList.toggle('is-error', error);
    box.querySelector('b').textContent = title;
    box.querySelector('span').textContent = text;
    box.querySelector('.btn')?.remove();

    if (retry) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn btn-ghost btn-sm';
      button.textContent = 'Try again';
      button.addEventListener('click', () => load({ manual: true }));
      box.appendChild(button);
    }
    box.style.display = 'flex';
  }

  function renderSkeleton() {
    $('empty').style.display = 'none';
    $('rows').innerHTML = Array.from({ length: 4 }, () => `
      <tr>${Array.from({ length: 10 }, (_, i) =>
        `<td><span class="skel" style="width:${i === 1 ? 140 : 56}px"></span></td>`).join('')}</tr>
    `).join('');
  }

  function renderTable() {
    const query = $('search').value.trim().toLowerCase();

    const visible = registrations
      .map((row, index) => ({ row, no: total - index }))
      .filter(({ row }) =>
        (activeFilter === 'All' || row.route === activeFilter) &&
        [row.empId, row.name, row.mobile, row.gender, row.route, row.pickup, row.food, row.shift, row.days]
          .join(' ').toLowerCase().includes(query)
      );

    $('count').textContent = total;
    $('passCount').textContent = `${total} employee${total === 1 ? '' : 's'} registered`;

    if (!visible.length) {
      $('rows').replaceChildren();
      setEmpty(total === 0
        ? { title: 'No registrations yet', text: 'Be the first one in — new entries appear here instantly.' }
        : { title: 'No matching registrations', text: 'Try another search term or route filter.' });
      return;
    }

    $('empty').style.display = 'none';

    $('rows').innerHTML = visible.map(({ row, no }) => {
      const routeIdx = Math.max(0, C.routes.indexOf(row.route)) % 3;
      const foodIdx = Math.max(0, C.food.indexOf(row.food)) % 2;
      return `
        <tr${row.id === highlightId ? ' class="new"' : ''}>
          <td class="num">${no}</td>
          <td>
            <div class="emp">
              <i style="background:hsl(${hue(row.name)} 62% 44%)">${escapeHTML(initials(row.name))}</i>
              <div><b>${escapeHTML(row.name)}</b><small>ID ${escapeHTML(row.empId)}</small></div>
            </div>
          </td>
          <td>${escapeHTML(row.mobile)}</td>
          <td>${escapeHTML(row.gender)}</td>
          <td><span class="tag r${routeIdx}">${escapeHTML(row.route)}</span></td>
          <td>${escapeHTML(row.pickup)}</td>
          <td><span class="tag f${foodIdx}">${escapeHTML(row.food)}</span></td>
          <td>${escapeHTML(row.shift)}</td>
          <td>${escapeHTML(row.days)}</td>
          <td class="num">${escapeHTML(formatTime(row.time))}</td>
        </tr>`;
    }).join('');
  }

  function setLive(state, text) {
    $('live').className = `live ${state}`;
    $('liveText').textContent = text;
  }

  /* ---------------- loading data ---------------- */

  async function load({ manual = false } = {}) {
    if (manual) $('refresh').classList.add('spinning');

    try {
      const headers = { Accept: 'application/json' };
      if (adminKey) headers.Authorization = `Bearer ${adminKey}`;

      const response = await fetch('/api/registrations', { headers, cache: 'no-store' });
      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        const error = new Error(result.error || `Server error (${response.status}).`);
        error.status = response.status;
        error.code = result.code;
        throw error;
      }

      registrations = result.registrations || [];
      total = result.total ?? registrations.length;
      isAdmin = Boolean(result.admin);
      loadedOnce = true;

      $('export').hidden = !isAdmin;
      renderStats();
      renderTable();
      setLive('on', `Live · ${new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`);
    } catch (error) {
      if (error.status === 401) throw error;     // organizer key problem: handled by caller

      setLive('off', 'Offline');

      if (!loadedOnce) {
        $('rows').replaceChildren();
        renderStats();
        setEmpty({
          title: error.code === 'DB_NOT_CONFIGURED' ? 'Setup not finished' : 'Could not load registrations',
          text: error.code === 'DB_NOT_CONFIGURED'
            ? 'The database is not connected yet. The site owner needs to finish setup.'
            : 'Check your connection and try again.',
          error: true,
          retry: true
        });
      } else if (manual) {
        toast('Could not refresh. Showing the last loaded list.', true);
      }
    } finally {
      $('refresh').classList.remove('spinning');
    }
  }

  function startPolling() {
    clearInterval(pollTimer);
    pollTimer = setInterval(() => { if (!document.hidden) load().catch(() => {}); }, POLL_MS);
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) load().catch(() => {});
  });

  $('refresh').addEventListener('click', () => load({ manual: true }).catch(() => {}));

  /* ---------------- filters & search ---------------- */

  ['All', ...C.routes].forEach(name => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip' + (name === 'All' ? ' on' : '');
    chip.textContent = name;
    chip.setAttribute('aria-pressed', String(name === 'All'));
    $('chips').appendChild(chip);
  });

  $('chips').addEventListener('click', event => {
    const chip = event.target.closest('.chip');
    if (!chip) return;
    activeFilter = chip.textContent;
    [...$('chips').children].forEach(button => {
      button.classList.toggle('on', button === chip);
      button.setAttribute('aria-pressed', String(button === chip));
    });
    renderTable();
  });

  $('search').addEventListener('input', renderTable);

  /* ---------------- organizer access ---------------- */

  function orgNote(text, kind = '') {
    $('orgNote').textContent = text;
    $('orgNote').className = `org-note ${kind}`;
  }

  $('orgToggle').addEventListener('click', () => {
    const open = $('orgPanel').hidden;
    $('orgPanel').hidden = !open;
    $('orgToggle').setAttribute('aria-expanded', String(open));
    if (open) $('orgKey').focus();
  });

  async function unlock() {
    const key = $('orgKey').value.trim();
    if (!key) { orgNote('Enter the organizer key.', 'bad'); return; }

    adminKey = key;
    $('orgUnlock').disabled = true;
    orgNote('Checking…');

    try {
      await load({ manual: true });
      if (!isAdmin) throw new Error('Could not verify the organizer key.');
      $('orgKey').value = '';
      $('orgKey').hidden = $('orgUnlock').hidden = true;
      $('orgLock').hidden = false;
      orgNote('Organizer access on — full mobile numbers and CSV export are available.', 'ok');
    } catch (error) {
      adminKey = '';
      isAdmin = false;
      orgNote(error.message, 'bad');
    } finally {
      $('orgUnlock').disabled = false;
    }
  }

  $('orgUnlock').addEventListener('click', unlock);
  $('orgKey').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); unlock(); } });

  $('orgLock').addEventListener('click', async () => {
    adminKey = '';
    isAdmin = false;
    $('orgKey').hidden = $('orgUnlock').hidden = false;
    $('orgLock').hidden = true;
    orgNote('');
    await load().catch(() => {});
  });

  /* ---------------- CSV export (organizers) ---------------- */

  function csvCell(value) {
    let text = String(value ?? '');
    if (/^\s*[=+\-@]/.test(text)) text = `'${text}`;      // stop spreadsheet formulas
    return `"${text.replace(/"/g, '""')}"`;
  }

  $('export').addEventListener('click', () => {
    if (!isAdmin) { toast('Organizer access is required.', true); return; }

    const rows = [
      ['Registered at', 'Employee ID', 'Name', 'Mobile', 'Gender', 'Route', 'Pickup', 'Food', C.extra1.label, C.extra2.label],
      ...registrations.map(r => [r.time, r.empId, r.name, r.mobile, r.gender, r.route, r.pickup, r.food, r.shift, r.days])
    ];

    const csv = rows.map(row => row.map(csvCell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: 'engie-picnic-registrations.csv' });

    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast('CSV downloaded.');
  });

  /* ---------------- confetti ---------------- */

  function confetti() {
    if (reducedMotion) return;
    const canvas = $('fx');
    const ctx = canvas.getContext('2d');
    const ratio = window.devicePixelRatio || 1;
    canvas.width = innerWidth * ratio;
    canvas.height = innerHeight * ratio;
    ctx.scale(ratio, ratio);

    const colors = ['#22d3ee', '#4f8cff', '#ffc247', '#34d399', '#ff6b81', '#8b7cff'];
    const pieces = Array.from({ length: 110 }, () => ({
      x: innerWidth / 2, y: innerHeight * 0.7,
      vx: (Math.random() - 0.5) * 16, vy: -Math.random() * 15 - 5,
      size: 5 + Math.random() * 6, rot: Math.random() * 6,
      vr: (Math.random() - 0.5) * 0.4, color: colors[(Math.random() * colors.length) | 0]
    }));

    let frame = 0;
    (function tick() {
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      pieces.forEach(p => {
        p.vy += 0.35; p.x += p.vx; p.y += p.vy; p.vx *= 0.99; p.rot += p.vr;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.max(0, 1 - frame / 110);
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
      });
      if (++frame < 110) requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, innerWidth, innerHeight);
    })();
  }

  /* ---------------- form submit ---------------- */

  const form = $('form');
  const submitButton = $('submit');
  const message = $('msg');

  function showMessage(text, ok = false) {
    message.textContent = text;
    message.className = 'msg' + (ok ? ' ok' : '');
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submitButton.disabled) return;
    showMessage('');

    const values = {};
    const missing = [];
    FIELD_IDS.forEach(id => {
      values[id] = $(id).value.trim();
      if (!values[id]) missing.push(id);
    });

    if (missing.length) {
      missing.forEach(markBad);
      showMessage('Please fill in every field.');
      const focusable = missing.find(id => !$(id).disabled);
      if (focusable) $(focusable).focus();
      return;
    }

    if (!/^[6-9]\d{9}$/.test(values.mobile)) {
      markBad('mobile');
      showMessage('Enter a valid 10-digit mobile number.');
      $('mobile').focus();
      return;
    }

    values.website = $('website').value;     // honeypot

    submitButton.disabled = true;
    submitButton.classList.add('loading');
    let saved = false;

    try {
      const response = await fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(values)
      });
      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        showMessage(result.error || `Server error (${response.status}).`);
        if (result.field && FIELD_IDS.includes(result.field)) { markBad(result.field); $(result.field).focus(); }
        return;
      }

      saved = true;
      highlightId = result.registration?.id || null;

      submitButton.classList.remove('loading');
      submitButton.classList.add('done');

      form.reset();
      FIELD_IDS.forEach(clearBad);
      updatePickupOptions();

      showMessage('You are registered. Your entry is in the list below.', true);
      toast('Registration saved successfully.');
      confetti();

      await load().catch(() => {});
      $('list').scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
    } catch {
      showMessage('Could not confirm the result. Check the list below before trying again.');
    } finally {
      submitButton.classList.remove('loading');
      setTimeout(() => {
        submitButton.classList.remove('done');
        submitButton.disabled = false;
      }, saved ? 1500 : 0);
    }
  });

  /* ---------------- reveal on scroll ---------------- */

  const reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) { entry.target.classList.add('in'); observer.unobserve(entry.target); }
      });
    }, { threshold: 0.08 });
    reveals.forEach(el => observer.observe(el));
  } else {
    reveals.forEach(el => el.classList.add('in'));
  }

  /* ---------------- start ---------------- */

  renderStats(true);
  renderSkeleton();
  load().catch(() => {});
  startPolling();
})();
