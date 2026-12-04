/* HearWell concept website. All app activity is illustrative: no microphone access, no voice recognition, no device link. */
(() => {
  'use strict';

  const PROFILE_KEY = 'hearwell_concept_profiles_v1';
  const SETTINGS_KEY = 'hearwell_concept_settings_v1';
  const seeds = [
    { id: 'demo-mom', name: 'Mom', relationship: 'Family', emphasis: 78, quiet: 62, tint: 'lavender' },
    { id: 'demo-alex', name: 'Alex', relationship: 'Friend', emphasis: 68, quiet: 51, tint: 'peach' },
    { id: 'demo-jordan', name: 'Jordan', relationship: 'Classmate', emphasis: 73, quiet: 60, tint: 'mint' }
  ];
  const initialSettings = { mode: 'adaptive', speech: 72, noise: 58, stranger: true, fallback: false };
  const $ = (id) => document.getElementById(id);
  const icon = (name) => `<svg aria-hidden="true"><use href="#ic-${name}"/></svg>`;
  const clamp = (val, low = 0, high = 100) => Math.max(low, Math.min(high, Number(val) || 0));
  const escapeHTML = (s) => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const colors = ['lavender', 'peach', 'mint', 'sky'];

  function loadJSON(key, fallback) {
    try {
      const val = localStorage.getItem(key);
      return val === null ? fallback : JSON.parse(val);
    } catch (_error) { return fallback; }
  }
  function profileValid(p) {
    return p && typeof p.id === 'string' && typeof p.name === 'string' && p.name.length > 0 && typeof p.relationship === 'string';
  }
  let storedProfiles = loadJSON(PROFILE_KEY, seeds);
  let profiles = Array.isArray(storedProfiles) ? storedProfiles.filter(profileValid).map(p => ({...p, emphasis: clamp(p.emphasis), quiet: clamp(p.quiet), tint: colors.includes(p.tint) ? p.tint : 'lavender'})) : seeds.map(p => ({...p}));
  const settings = {...initialSettings, ...loadJSON(SETTINGS_KEY, initialSettings)};
  settings.speech = clamp(settings.speech); settings.noise = clamp(settings.noise);
  settings.mode = ['adaptive','focus','aware'].includes(settings.mode) ? settings.mode : 'adaptive';
  settings.stranger = Boolean(settings.stranger); settings.fallback = Boolean(settings.fallback);
  let activePersonId = profiles[0]?.id ?? null;
  let calibrationId = profiles[0]?.id ?? null;
  let temporarySpeaker = false;
  let walkthroughStep = 0;
  let editingId = null;
  let lastFocus = null;
  let toastTimeout = null;
  let searchTerm = '';

  const persistProfiles = () => { try { localStorage.setItem(PROFILE_KEY, JSON.stringify(profiles)); } catch (_) {} };
  const persistSettings = () => { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (_) {} };

  function notify(message) {
    $('toast-text').textContent = message;
    $('toast').classList.add('show');
    window.clearTimeout(toastTimeout);
    toastTimeout = window.setTimeout(() => $('toast').classList.remove('show'), 3300);
  }
  function updateRange(input, value) {
    input.value = value;
    input.style.setProperty('--pct', `${value}%`);
  }
  function profileAvatar(p) {
    return `<span class="profile-avatar ${escapeHTML(p.tint)}">${escapeHTML(p.name.trim().charAt(0).toUpperCase() || '?')}</span>`;
  }
  function personName() {
    if (temporarySpeaker) return 'New speaker (temporary)';
    return profiles.find(p => p.id === activePersonId)?.name || 'Open listening';
  }

  function showView(name) {
    document.querySelectorAll('.app-tab').forEach(el => {
      const active = el.dataset.tab === name;
      el.classList.toggle('active', active);
      el.setAttribute('aria-selected', String(active));
      el.tabIndex = active ? 0 : -1;
    });
    document.querySelectorAll('.app-view').forEach(el => {
      const active = el.id === `view-${name}`;
      el.hidden = !active;
      el.classList.toggle('active', active);
    });
    $('breadcrumb-name').textContent = {home:'OVERVIEW',people:'YOUR PEOPLE',calibrate:'CALIBRATION',device:'DEVICE'}[name];
    if (name === 'people') renderPeople();
    if (name === 'calibrate') renderCalibration();
  }

  document.querySelectorAll('.app-tab').forEach(button => button.addEventListener('click', () => showView(button.dataset.tab)));
  $('home-see-people').addEventListener('click', () => showView('people'));
  document.querySelectorAll('.app-tab').forEach((button, index, tabs) => button.addEventListener('keydown', event => {
    if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    const diff = ['ArrowRight','ArrowDown'].includes(event.key) ? 1 : -1;
    const next = tabs[(index + diff + tabs.length) % tabs.length];
    showView(next.dataset.tab);
    next.focus();
  }));

  function renderOverview() {
    $('nav-count').textContent = String(profiles.length);
    const top = profiles.slice(0, 3);
    const renderCard = (p) => `<button type="button" class="preview-person ${!temporarySpeaker && activePersonId===p.id ? 'selected' : ''}" data-focus="${escapeHTML(p.id)}" aria-pressed="${!temporarySpeaker && activePersonId===p.id}">${profileAvatar(p)}<span><strong>${escapeHTML(p.name)}</strong><small>${!temporarySpeaker && activePersonId===p.id ? 'Currently focused' : escapeHTML(p.relationship)}</small></span><span class="preview-dot"></span></button>`;
    let cardMarkup = top.map(renderCard).join('');
    if (temporarySpeaker) {
      cardMarkup += `<button type="button" class="preview-person selected" data-save-temporary="true"><span class="profile-avatar sky">?</span><span><strong>New voice</strong><small>Tap to save profile</small></span><span class="preview-dot"></span></button>`;
    }
    if (!profiles.length && !temporarySpeaker) cardMarkup = `<div class="empty-state"><strong>No people added yet</strong>Go to Your people to create a demo profile.</div>`;
    $('people-preview').innerHTML = cardMarkup;

    $('speech-focus-display').textContent = `${settings.speech}%`;
    $('noise-reduction-display').textContent = `${settings.noise}%`;
    updateRange($('speech-focus'), settings.speech);
    updateRange($('noise-reduction'), settings.noise);
    $('stranger-enabled').checked = settings.stranger;
    document.querySelectorAll('[data-mode]').forEach(btn => {
      btn.classList.toggle('selected', btn.dataset.mode === settings.mode);
      btn.setAttribute('aria-pressed', String(btn.dataset.mode === settings.mode));
    });
    const descriptions = {
      adaptive:'Balances voice focus with awareness of your surroundings.',
      focus:'Illustrates stronger attention to a chosen conversation.',
      aware:'Illustrates gentler filtering to preserve more ambient sounds.'
    };
    $('mode-explainer').textContent = descriptions[settings.mode];
    $('ambient-value').textContent = `${settings.noise}% suppression*`;
    $('sound-label').textContent = settings.fallback ? 'Standard mode (demo)' : `${personName()} in focus`;
    $('active-listening-title').textContent = settings.fallback ? 'Safety fallback (demo)' : ({adaptive:'Adaptive listening',focus:'Conversation focus',aware:'Awareness mode'}[settings.mode]);
    $('listening-status').innerHTML = settings.fallback ? `${icon('shield')} Standard mode simulated` : `${icon('sparkle')} ${temporarySpeaker ? 'Temporary voice tracked' : 'Following conversation'}`;
    $('simulate-stranger').innerHTML = temporarySpeaker ? `End temporary focus ${icon('close')}` : `Simulate a new voice ${icon('arrow')}`;
  }

  $('people-preview').addEventListener('click', (event) => {
    const temp = event.target.closest('[data-save-temporary]');
    if (temp) { openProfileModal(null, true); return; }
    const btn = event.target.closest('[data-focus]');
    if (!btn) return;
    temporarySpeaker = false;
    activePersonId = btn.dataset.focus;
    renderOverview();
    notify(`${profiles.find(p => p.id === activePersonId)?.name || 'Speaker'} selected in demo`);
  });
  $('speech-focus').addEventListener('input', e => { settings.speech = clamp(e.target.value); persistSettings(); renderOverview(); });
  $('noise-reduction').addEventListener('input', e => { settings.noise = clamp(e.target.value); persistSettings(); renderOverview(); });
  document.querySelectorAll('[data-mode]').forEach(btn => btn.addEventListener('click', () => {
    settings.mode = btn.dataset.mode;
    persistSettings(); renderOverview();
  }));
  $('stranger-enabled').addEventListener('change', e => {
    settings.stranger = e.target.checked;
    if (!settings.stranger && temporarySpeaker) temporarySpeaker = false;
    persistSettings(); renderOverview();
    notify(settings.stranger ? 'Temporary-speaker demo enabled' : 'Temporary-speaker demo disabled');
  });
  $('simulate-stranger').addEventListener('click', () => {
    if (temporarySpeaker) {
      temporarySpeaker = false; renderOverview(); notify('Temporary voice discarded'); return;
    }
    if (!settings.stranger) { notify('Enable new-speaker adaptation first'); return; }
    if (settings.fallback) { notify('Disable safety fallback to preview adaptation'); return; }
    temporarySpeaker = true; renderOverview(); notify('Unfamiliar voice tracked temporarily (simulation)');
  });

  function renderPeople() {
    $('nav-count').textContent = String(profiles.length);
    $('profile-count').textContent = `${profiles.length} ${profiles.length === 1 ? 'profile' : 'profiles'}`;
    const filtered = profiles.filter(p => `${p.name} ${p.relationship}`.toLowerCase().includes(searchTerm));
    if (!filtered.length) {
      $('people-grid').innerHTML = `<div class="empty-state"><strong>${searchTerm ? 'No matching people' : 'Your people list is empty'}</strong>${searchTerm ? 'Try a different search.' : 'Select “Add a person” to make your first demo profile.'}</div>`;
      return;
    }
    $('people-grid').innerHTML = filtered.map(p => `<article class="profile-card"><div class="profile-card-top">${profileAvatar(p)}<div><h4>${escapeHTML(p.name)}</h4><p>${escapeHTML(p.relationship)} · Demo profile</p></div></div><div class="profile-card-meta"><span>Voice emphasis</span><strong>${p.emphasis}%</strong></div><div class="profile-card-meta"><span>Background suppression</span><strong>${p.quiet}%</strong></div><div class="profile-actions"><button class="profile-action primary" type="button" data-calibrate="${escapeHTML(p.id)}">${icon('sliders')} Calibrate</button><button class="profile-action" type="button" data-edit="${escapeHTML(p.id)}">${icon('edit')} Edit</button><button class="profile-action danger" type="button" data-delete="${escapeHTML(p.id)}" aria-label="Remove ${escapeHTML(p.name)}">${icon('trash')}</button></div></article>`).join('');
  }
  $('people-search').addEventListener('input', (e) => { searchTerm = e.target.value.trim().toLowerCase(); renderPeople(); });
  $('people-grid').addEventListener('click', e => {
    const cal = e.target.closest('[data-calibrate]');
    const edit = e.target.closest('[data-edit]');
    const del = e.target.closest('[data-delete]');
    if (cal) { calibrationId = cal.dataset.calibrate; walkthroughStep = 0; showView('calibrate'); }
    if (edit) openProfileModal(edit.dataset.edit);
    if (del) {
      const profile = profiles.find(p => p.id === del.dataset.delete);
      if (!profile || !window.confirm(`Remove ${profile.name} from your demo profiles?`)) return;
      profiles = profiles.filter(p => p.id !== profile.id);
      if (activePersonId === profile.id) activePersonId = profiles[0]?.id ?? null;
      if (calibrationId === profile.id) calibrationId = profiles[0]?.id ?? null;
      persistProfiles(); renderPeople(); renderOverview(); notify(`${profile.name} removed`);
    }
  });
  $('add-profile').addEventListener('click', () => openProfileModal());

  function openProfileModal(id = null, fromTemporary = false) {
    const existing = profiles.find(p => p.id === id);
    editingId = existing?.id ?? null;
    $('modal-title').textContent = existing ? 'Edit person' : (fromTemporary ? 'Save temporary speaker' : 'Add a person');
    $('modal-description').textContent = fromTemporary
      ? 'A real device would ask permission before enrolling an unfamiliar speaker. Here, you can save a new demo profile only.'
      : (existing ? 'Update this demo profile. No voice recordings or recognition data are involved.' : 'Add a name and example listening preferences. Real voice enrollment is not available in this demo.');
    $('profile-name').value = existing?.name ?? (fromTemporary ? 'New speaker' : '');
    $('profile-relationship').value = existing?.relationship ?? 'Friend';
    $('profile-consent').checked = Boolean(existing);
    $('modal-submit').innerHTML = `${existing ? 'Save changes' : 'Add person'} ${icon('arrow')}`;
    $('profile-modal').hidden = false;
    document.body.classList.add('modal-open');
    lastFocus = document.activeElement;
    $('profile-name').focus();
  }
  function closeModal() {
    $('profile-modal').hidden = true;
    document.body.classList.remove('modal-open');
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
    lastFocus = null;
  }
  $('modal-close').addEventListener('click', closeModal);
  $('modal-cancel').addEventListener('click', closeModal);
  $('profile-modal').addEventListener('click', e => { if (e.target === $('profile-modal')) closeModal(); });
  document.addEventListener('keydown', e => {
    if ($('profile-modal').hidden) return;
    if (e.key === 'Escape') closeModal();
    if (e.key === 'Tab') {
      const focusables = Array.from($('profile-modal').querySelectorAll('button,input,select')).filter(el => !el.disabled);
      const first = focusables[0], last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  $('profile-form').addEventListener('submit', e => {
    e.preventDefault();
    const name = $('profile-name').value.trim();
    if (!name || !$('profile-consent').checked) { notify('Enter a name and confirm consent'); return; }
    const relationship = $('profile-relationship').value;
    let record = profiles.find(p => p.id === editingId);
    if (record) { record.name = name; record.relationship = relationship; }
    else {
      record = {
        id: `person-${Date.now()}-${Math.floor(Math.random() * 100000)}`,
        name, relationship, emphasis: 72, quiet: 58, tint: colors[profiles.length % colors.length]
      };
      profiles.push(record);
    }
    activePersonId = record.id; calibrationId = record.id;
    temporarySpeaker = false;
    persistProfiles(); renderPeople(); renderOverview(); renderCalibration(); closeModal();
    notify(editingId ? 'Profile updated' : `${name} added to your demo people`);
    showView('people');
  });

  function renderCalibration() {
    const select = $('calibration-person');
    if (!profiles.some(p => p.id === calibrationId)) calibrationId = profiles[0]?.id ?? null;
    if (!profiles.length) {
      select.innerHTML = '<option value="">Add a profile first</option>';
      select.disabled = true;
      $('cal-next').disabled = true;
      $('save-calibration').disabled = true;
      $('person-emphasis').disabled = true; $('person-quiet').disabled = true;
      $('cal-step-description').textContent = 'Go to Your people to create a demo profile, then return to explore calibration.';
      return;
    }
    select.disabled = false; $('cal-next').disabled = false; $('save-calibration').disabled = false;
    $('person-emphasis').disabled = false; $('person-quiet').disabled = false;
    select.innerHTML = profiles.map(p => `<option value="${escapeHTML(p.id)}" ${p.id === calibrationId ? 'selected' : ''}>${escapeHTML(p.name)}</option>`).join('');
    const person = profiles.find(p => p.id === calibrationId);
    updateRange($('person-emphasis'), person.emphasis);
    updateRange($('person-quiet'), person.quiet);
    $('person-emphasis-display').textContent = `${person.emphasis}%`;
    $('person-quiet-display').textContent = `${person.quiet}%`;
    renderWalkthrough();
  }
  const stages = [
    {step:'STEP 1 — CONSENT', title:'Ask for permission', text:'Explain how a voice profile would be used, and make sure the speaker is comfortable taking part.', next:'Continue the walkthrough'},
    {step:'STEP 2 — VOICE EXAMPLES', title:'Learn the voice', text:'In a future product, the person could speak a few sample phrases so the AI can estimate voice characteristics. This website does not record audio.', next:'Next: listening preferences'},
    {step:'STEP 3 — PERSONALIZATION', title:'Make it feel right', text:'Explore the emphasis and background settings alongside. A real device would need clinician-defined safe output levels.', next:'Finish walkthrough'},
    {step:'WORKFLOW COMPLETE', title:'Ready for the next step', text:'You have previewed the enrollment journey. No voice was captured or learned. You can save the illustrative preferences on the right.', next:'Restart walkthrough'}
  ];
  function renderWalkthrough() {
    const stage = stages[walkthroughStep];
    $('cal-step-label').textContent = stage.step;
    $('cal-step-title').textContent = stage.title;
    $('cal-step-description').textContent = stage.text;
    $('cal-next').innerHTML = `${stage.next} ${icon('arrow')}`;
    document.querySelector('.calibration-number').textContent = `${String(Math.min(walkthroughStep + 1, 3)).padStart(2,'0')} / 03`;
    for (let i = 1; i <= 3; i++) $(`cal-progress-${i}`).classList.toggle('complete', i <= walkthroughStep + 1);
  }
  $('calibration-person').addEventListener('change', e => { calibrationId = e.target.value; walkthroughStep = 0; renderCalibration(); });
  $('cal-next').addEventListener('click', () => {
    walkthroughStep = (walkthroughStep + 1) % 4;
    renderWalkthrough();
    if (walkthroughStep === 3) notify('Setup walkthrough completed — no audio captured');
  });
  $('person-emphasis').addEventListener('input', e => { updateRange(e.target, e.target.value); $('person-emphasis-display').textContent = `${e.target.value}%`; });
  $('person-quiet').addEventListener('input', e => { updateRange(e.target, e.target.value); $('person-quiet-display').textContent = `${e.target.value}%`; });
  $('save-calibration').addEventListener('click', () => {
    const record = profiles.find(p => p.id === calibrationId);
    if (!record) return;
    record.emphasis = clamp($('person-emphasis').value);
    record.quiet = clamp($('person-quiet').value);
    persistProfiles(); renderOverview(); renderPeople();
    notify(`${record.name}'s demo preferences saved`);
  });

  $('fallback-toggle').checked = settings.fallback;
  $('fallback-toggle').addEventListener('change', e => {
    settings.fallback = e.target.checked;
    if (settings.fallback) temporarySpeaker = false;
    persistSettings(); renderOverview();
    $('device-safe-text').textContent = settings.fallback
      ? 'Fallback indicator ON in the demo. No audio or hardware behavior has changed.'
      : 'This toggle changes the demo indicator only. No device is connected.';
    notify(settings.fallback ? 'Fallback indicator enabled (demo only)' : 'Fallback indicator disabled (demo only)');
  });
  $('footer-year').textContent = String(new Date().getFullYear());

  const mobileMenu = $('mobile-menu');
  mobileMenu.addEventListener('click', () => {
    const open = $('site-navigation').classList.toggle('open');
    mobileMenu.setAttribute('aria-expanded', String(open));
    mobileMenu.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  });
  document.querySelectorAll('#site-navigation a').forEach(link => link.addEventListener('click', () => {
    $('site-navigation').classList.remove('open'); mobileMenu.setAttribute('aria-expanded','false');
    mobileMenu.setAttribute('aria-label','Open navigation');
  }));
  // Decorative waveform animation; it never reads the microphone or actual surrounding sound.
  const bars = $('sound-wave-bars');
  for (let i = 0; i < 20; i++) {
    const bar = document.createElement('i');
    bar.style.height = `${6 + Math.floor(Math.abs(Math.sin(i * 1.23)) * 17)}px`;
    bar.style.animationDelay = `${(i % 7) * -0.14}s`;
    bars.appendChild(bar);
  }
  renderOverview();
  renderPeople();
  renderCalibration();
  showView('home');
})();
