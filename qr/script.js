// =========================================================
// CONFIGURATION (modifie ici quand tu as ton lien Snap)
// =========================================================
const SNAP_USERNAME = 's_jrn42';
const SNAP_URL = `https://www.snapchat.com/add/${SNAP_USERNAME}`;
const SNAP_DEEP_LINK = `snapchat://add/${SNAP_USERNAME}`;
const UNLOCK_HOUR = 22; // Début mode célibataire : 22h00
const LOCK_HOUR = 6;    // Fin mode nuit : 06h00 du matin
const AUTO_REDIRECT_SECONDS = 3;

// =========================================================
// CONFIG MODE PROTECTION (code PIN stocké uniquement sous forme de hash PBKDF2-SHA256)
// =========================================================
const SHIELD_SALT_HEX = '1e52fb3576e9746f5b4cbe7ae7482b78';
const SHIELD_HASH_HEX = 'cf4a85a03da6c0c16632d705b6c371fe86fbf3bb1f2bd1a788ca7ba94e644a44';
const SHIELD_ITERATIONS = 100000;

// Synchro globale persistante sans compte via Abacus (CORS OK, aucune limite de 12h)
const SHIELD_NS = 'celib-shield-52bbc789f289';
const SHIELD_KEY = 'state';
const SHIELD_WRITE_KEY = '0c705215-edfc-45e3-8020-9247000018b0';
const SHIELD_STORAGE_KEY = 'celib_shield_state_v1';
const SHIELD_LOCKOUT_KEY = 'celib_shield_lock_v1';
const ORIGINAL_TITLE = 'Célibataire après 22h';

const SHIELD_MODE_TO_DIGIT = {
  '1h': 2,
  '2h': 3,
  '6h': 4,
  '24h': 5,
};
const SHIELD_DIGIT_TO_MODE = {
  2: '1h',
  3: '2h',
  4: '6h',
  5: '24h',
};

const SHIELD_DURATIONS = {
  '1h': 60 * 60 * 1000,
  '2h': 2 * 60 * 60 * 1000,
  '6h': 6 * 60 * 60 * 1000,
  '24h': 24 * 60 * 60 * 1000,
  forever: null,
};

// =========================================================
// ÉLÉMENTS DU DOM
// =========================================================
const body = document.body;
const appRoot = document.getElementById('app-root');
let scanPill = null;
let scanCountText = null;
let viewBefore = null;
let viewAfter = null;
let countdownEl = null;
let btnForceSnap = null;
let btnForceLabel = null;
let btnDirectSnap = null;
let redirectSecondsEl = null;
let redirectProgressEl = null;
let isSnapMounted = false;
let hasInitializedCounter = false;
const themeMeta = document.querySelector('meta[name="theme-color"]');

// Éléments overlay protection & modale cachée
const louOverlay = document.getElementById('lou-overlay');
const louFrame = document.getElementById('lou-frame');
const shieldModal = document.getElementById('shield-modal');
const shieldBackdrop = document.getElementById('shield-backdrop');
const shieldClose = document.getElementById('shield-close');
const shieldPinView = document.getElementById('shield-pin-view');
const shieldPanelView = document.getElementById('shield-panel-view');
const shieldPinMsg = document.getElementById('shield-pin-msg');
const pinDots = document.getElementById('pin-dots');
const shieldKeypad = document.getElementById('shield-keypad');
const shieldStatusBadge = document.getElementById('shield-status-badge');
const shieldStatusLabel = document.getElementById('shield-status-label');
const shieldStatusDetail = document.getElementById('shield-status-detail');
const durationGrid = document.getElementById('duration-grid');
const shieldDisableBtn = document.getElementById('shield-disable-btn');
const shieldSyncNote = document.getElementById('shield-sync-note');

function getSnapAppMarkup() {
  return `
  <div class="bg-scene" aria-hidden="true">
    <div class="orb orb-1"></div>
    <div class="orb orb-2"></div>
    <div class="orb orb-3"></div>
    <div class="noise-overlay"></div>
  </div>

  <main class="app-shell">
    <section class="card" id="status-card" aria-live="polite">
      <header class="card-header">
        <div class="scan-pill" id="scan-pill">
          <span class="status-dot" aria-hidden="true"></span>
          <span id="scan-count-text">...</span>
        </div>
      </header>

      <div class="hero-emblem" aria-hidden="true">
        <div class="emblem-ring"></div>
        <div class="emblem-core" id="emblem-icon">
          <svg class="icon-lock" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
          </svg>
          <svg class="icon-unlocked" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2.2c-2.6 0-4.7 1.9-4.9 4.5-.1 1-.1 2.2.1 3.3-.5.2-1.1.3-1.5.1-.4-.2-.8.1-.9.5-.1.4.2.8.6 1 .5.2 1.2.4 1.6.7-.3.9-1.1 2-2.7 2.6-.5.2-.7.7-.5 1.1.2.3.5.5.9.5.8 0 1.6.3 2 .7.2.2.4.5.6.7.3.4.9.5 1.4.2.5-.3 1-.3 1.4 0 .6.4 1.3.7 2 .7s1.4-.3 2-.7c.4-.3.9-.3 1.4 0 .5.3 1.1.2 1.4-.2.2-.2.4-.5.6-.7.4-.4 1.2-.7 2-.7.4 0 .7-.2.9-.5.2-.4 0-.9-.5-1.1-1.6-.6-2.4-1.7-2.7-2.6.4-.3 1.1-.5 1.6-.7.4-.2.7-.6.6-1-.1-.4-.5-.7-.9-.5-.4.2-1 .1-1.5-.1.2-1.1.2-2.3.1-3.3C16.7 4.1 14.6 2.2 12 2.2Z" />
          </svg>
        </div>
      </div>

      <div class="view view-before" id="view-before">
        <h1 class="headline">
          Célibataire<br />
          <span class="highlight">seulement après 22h</span>
        </h1>
        <p class="subtitle">
          Reviens ce soir pour débloquer l'accès automatique... ou tente ta chance maintenant.
        </p>

        <div class="countdown-box" aria-label="Temps restant avant 22h00">
          <span class="countdown-caption">Dispo dans</span>
          <div class="countdown-digits" id="countdown-timer">00h 00m 00s</div>
        </div>

        <button type="button" class="btn-snap" id="btn-force-snap">
          <span class="btn-glow" aria-hidden="true"></span>
          <svg class="snap-svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 2.2c-2.6 0-4.7 1.9-4.9 4.5-.1 1-.1 2.2.1 3.3-.5.2-1.1.3-1.5.1-.4-.2-.8.1-.9.5-.1.4.2.8.6 1 .5.2 1.2.4 1.6.7-.3.9-1.1 2-2.7 2.6-.5.2-.7.7-.5 1.1.2.3.5.5.9.5.8 0 1.6.3 2 .7.2.2.4.5.6.7.3.4.9.5 1.4.2.5-.3 1-.3 1.4 0 .6.4 1.3.7 2 .7s1.4-.3 2-.7c.4-.3.9-.3 1.4 0 .5.3 1.1.2 1.4-.2.2-.2.4-.5.6-.7.4-.4 1.2-.7 2-.7.4 0 .7-.2.9-.5.2-.4 0-.9-.5-1.1-1.6-.6-2.4-1.7-2.7-2.6.4-.3 1.1-.5 1.6-.7.4-.2.7-.6.6-1-.1-.4-.5-.7-.9-.5-.4.2-1 .1-1.5-.1.2-1.1.2-2.3.1-3.3C16.7 4.1 14.6 2.2 12 2.2Z" />
          </svg>
          <span class="btn-label" id="btn-force-label">Avoir le Snap quand même</span>
          <span class="btn-arrow" aria-hidden="true">→</span>
        </button>
      </div>

      <div class="view view-after" id="view-after" hidden>
        <h1 class="headline">
          22h passé,<br />
          <span class="highlight-night">célibataire.</span>
        </h1>
        <p class="subtitle" id="after-subtitle">
          Accès débloqué. Redirection automatique vers le Snap dans
          <strong id="redirect-seconds">3</strong>s...
        </p>

        <div class="progress-track" aria-hidden="true">
          <div class="progress-fill" id="redirect-progress"></div>
        </div>

        <a class="btn-snap btn-snap-night" id="btn-direct-snap" href="${SNAP_URL}">
          <span class="btn-glow" aria-hidden="true"></span>
          <svg class="snap-svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 2.2c-2.6 0-4.7 1.9-4.9 4.5-.1 1-.1 2.2.1 3.3-.5.2-1.1.3-1.5.1-.4-.2-.8.1-.9.5-.1.4.2.8.6 1 .5.2 1.2.4 1.6.7-.3.9-1.1 2-2.7 2.6-.5.2-.7.7-.5 1.1.2.3.5.5.9.5.8 0 1.6.3 2 .7.2.2.4.5.6.7.3.4.9.5 1.4.2.5-.3 1-.3 1.4 0 .6.4 1.3.7 2 .7s1.4-.3 2-.7c.4-.3.9-.3 1.4 0 .5.3 1.1.2 1.4-.2.2-.2.4-.5.6-.7.4-.4 1.2-.7 2-.7.4 0 .7-.2.9-.5.2-.4 0-.9-.5-1.1-1.6-.6-2.4-1.7-2.7-2.6.4-.3 1.1-.5 1.6-.7.4-.2.7-.6.6-1-.1-.4-.5-.7-.9-.5-.4.2-1 .1-1.5-.1.2-1.1.2-2.3.1-3.3C16.7 4.1 14.6 2.2 12 2.2Z" />
          </svg>
          <span class="btn-label">Ouvrir le Snap maintenant</span>
          <span class="btn-arrow" aria-hidden="true">→</span>
        </a>
      </div>
    </section>
  </main>`;
}

function mountSnapApp() {
  if (isSnapMounted || !appRoot) return;
  appRoot.innerHTML = getSnapAppMarkup();

  scanPill = document.getElementById('scan-pill');
  scanCountText = document.getElementById('scan-count-text');
  viewBefore = document.getElementById('view-before');
  viewAfter = document.getElementById('view-after');
  countdownEl = document.getElementById('countdown-timer');
  btnForceSnap = document.getElementById('btn-force-snap');
  btnForceLabel = document.getElementById('btn-force-label');
  btnDirectSnap = document.getElementById('btn-direct-snap');
  redirectSecondsEl = document.getElementById('redirect-seconds');
  redirectProgressEl = document.getElementById('redirect-progress');

  if (scanPill) {
    scanPill.addEventListener('click', handleScanPillClick);
  }
  if (btnForceSnap) {
    btnForceSnap.addEventListener('click', handleForceSnapClick);
  }
  if (btnDirectSnap) {
    btnDirectSnap.addEventListener('click', () => {
      clearNightTimers(true);
    });
  }

  isSnapMounted = true;
}

function unmountSnapApp() {
  if (!appRoot) return;
  appRoot.innerHTML = '';
  scanPill = null;
  scanCountText = null;
  viewBefore = null;
  viewAfter = null;
  countdownEl = null;
  btnForceSnap = null;
  btnForceLabel = null;
  btnDirectSnap = null;
  redirectSecondsEl = null;
  redirectProgressEl = null;
  isSnapMounted = false;
  isNightViewActive = false;
}

// =========================================================
// UTILITAIRES
// =========================================================
function pad(value) {
  return String(value).padStart(2, '0');
}

function hexToBytes(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function constantTimeEqualHex(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function verifyPin(pin) {
  if (!window.crypto || !window.crypto.subtle) return false;
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(pin),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: hexToBytes(SHIELD_SALT_HEX),
      iterations: SHIELD_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  const derivedHex = Array.from(new Uint8Array(derivedBits))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return constantTimeEqualHex(derivedHex, SHIELD_HASH_HEX);
}

// =========================================================
// ÉTAT & SYNCHRONISATION DU MODE PROTECTION
// =========================================================
let shieldState = { active: false, until: null, mode: null, updatedAt: 0 };
let isShieldResolved = false;
let isProtectionActive = false;

function normalizeState(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const active = Boolean(raw.active);
  const until = raw.until === null || typeof raw.until === 'number' ? raw.until : null;
  const updatedAt = typeof raw.updatedAt === 'number' ? raw.updatedAt : 0;
  const mode = typeof raw.mode === 'string' ? raw.mode : null;
  return { active, until, mode, updatedAt };
}

function isStateEffectivelyActive(state) {
  if (!state || !state.active) return false;
  if (state.until === null) return true;
  return Date.now() < state.until;
}

function readLocalShieldState() {
  try {
    const raw = localStorage.getItem(SHIELD_STORAGE_KEY);
    if (!raw) return null;
    return normalizeState(JSON.parse(raw));
  } catch {
    return null;
  }
}

function writeLocalShieldState(state) {
  try {
    localStorage.setItem(SHIELD_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Stockage local indisponible
  }
}

function encodeShieldValue(state) {
  if (!state || !state.active) return 0;
  if (state.until === null) return 1;
  const digit = SHIELD_MODE_TO_DIGIT[state.mode] || 2;
  const unixSec = Math.max(1, Math.floor(state.until / 1000));
  return unixSec * 10 + digit;
}

function decodeShieldValue(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) {
    return { active: false, until: null, mode: null, updatedAt: Date.now() };
  }
  if (num === 1) {
    return { active: true, until: null, mode: 'forever', updatedAt: Date.now() };
  }
  const digit = num % 10;
  const unixSec = Math.floor(num / 10);
  if (unixSec < 1700000000) {
    return { active: false, until: null, mode: null, updatedAt: Date.now() };
  }
  return {
    active: true,
    until: unixSec * 1000,
    mode: SHIELD_DIGIT_TO_MODE[digit] || '1h',
    updatedAt: Date.now(),
  };
}

async function fetchRemoteShieldState() {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 2500);

  try {
    const res = await fetch(
      `https://abacus.jasoncameron.dev/get/${SHIELD_NS}/${SHIELD_KEY}?_t=${Date.now()}`,
      { signal: controller.signal }
    );
    if (!res.ok) return null;
    const data = await res.json();
    if (typeof data?.value !== 'number') return null;
    return decodeShieldValue(data.value);
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

async function pushRemoteShieldState(state) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 6000);
  const encoded = encodeShieldValue(state);

  try {
    const res = await fetch(
      `https://abacus.jasoncameron.dev/set/${SHIELD_NS}/${SHIELD_KEY}?value=${encoded}`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${SHIELD_WRITE_KEY}`,
        },
        signal: controller.signal,
      }
    );
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timeoutId);
  }
}

function formatDurationRemaining(until) {
  if (until === null) return "Jusqu'à désactivation manuelle";
  const diffSec = Math.max(0, Math.floor((until - Date.now()) / 1000));
  const h = Math.floor(diffSec / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  if (h >= 24) {
    const d = Math.floor(h / 24);
    const remH = h % 24;
    return `Reste ~${d}j ${remH}h`;
  }
  if (h > 0) return `Reste ~${h}h ${pad(m)}m`;
  if (m > 0) return `Reste ~${m} min`;
  return `Reste ${diffSec}s`;
}

function applyShieldView(active) {
  isProtectionActive = active;

  if (active) {
    clearNightTimers();
    isNightViewActive = false;
    unmountSnapApp();
    body.classList.remove('is-after-22h');
    body.classList.add('is-protected');
    louOverlay.hidden = false;
    louOverlay.setAttribute('aria-hidden', 'false');
    document.title = "J'aime Lou";
    if (themeMeta) themeMeta.setAttribute('content', '#f6d1dc');

    if (louFrame.getAttribute('src') !== 'lou.html?v=4') {
      louFrame.setAttribute('src', 'lou.html?v=4');
    }
  } else {
    body.classList.remove('is-protected');
    louOverlay.hidden = true;
    louOverlay.setAttribute('aria-hidden', 'true');
    if (isShieldResolved) {
      mountSnapApp();
      document.title = ORIGINAL_TITLE;
      if (themeMeta) themeMeta.setAttribute('content', '#07070d');
      if (!hasInitializedCounter) {
        hasInitializedCounter = true;
        initDailyScanCounter();
      } else {
        const todayKey = getTodayKey();
        renderScanCount(getLocalScanCount(todayKey, false));
      }
    }
  }
}

function updateShieldPanelUI() {
  const active = isStateEffectivelyActive(shieldState);
  shieldStatusBadge.classList.toggle('is-on', active);
  shieldStatusLabel.textContent = active ? 'Actif' : 'Inactif';
  shieldStatusDetail.textContent = active
    ? `Page Lou affichée (${formatDurationRemaining(shieldState.until)}).`
    : 'Le mode normal est affiché.';
  shieldDisableBtn.hidden = !active;

  durationGrid.querySelectorAll('.dur-btn').forEach((btn) => {
    btn.classList.toggle('is-selected', active && btn.dataset.duration === shieldState.mode);
  });
}

async function setProtectionMode(durationKey) {
  const durationMs = SHIELD_DURATIONS[durationKey];
  const nextState =
    durationKey === 'off'
      ? { active: false, until: null, mode: null, updatedAt: Date.now() }
      : {
          active: true,
          until: durationMs === null ? null : Date.now() + durationMs,
          mode: durationKey,
          updatedAt: Date.now(),
        };

  shieldState = nextState;
  writeLocalShieldState(nextState);
  applyShieldView(isStateEffectivelyActive(nextState));
  updateShieldPanelUI();

  if (!isProtectionActive) {
    updateUI();
  }

  shieldSyncNote.textContent = 'Synchronisation...';
  const ok = await pushRemoteShieldState(nextState);
  if (ok) {
    shieldSyncNote.textContent = '✓ Synchronisé sur tous les appareils.';
    if (isProtectionActive) {
      setTimeout(() => {
        if (!shieldModal.hidden && !shieldPanelView.hidden) {
          closeShieldModal();
        }
      }, 650);
    }
  } else {
    shieldSyncNote.textContent = '⚠ Erreur synchro — actif en local uniquement.';
  }
}

// =========================================================
// MODALE CACHÉE : 3 TAPS RAPIDES + PAVÉ PIN + ANTI-BRUTEFORCE
// =========================================================
let enteredPin = '';
let isVerifying = false;
let cooldownTimerId = null;

function readLockout() {
  try {
    const raw = JSON.parse(localStorage.getItem(SHIELD_LOCKOUT_KEY) || '{}');
    return {
      fails: Number(raw.fails) || 0,
      until: Number(raw.until) || 0,
    };
  } catch {
    return { fails: 0, until: 0 };
  }
}

function writeLockout(data) {
  try {
    localStorage.setItem(SHIELD_LOCKOUT_KEY, JSON.stringify(data));
  } catch {}
}

function updatePinDots() {
  pinDots.querySelectorAll('span').forEach((dot, idx) => {
    dot.classList.toggle('filled', idx < enteredPin.length);
  });
}

function setKeypadDisabled(disabled) {
  shieldKeypad.querySelectorAll('.key-btn:not(.key-ghost)').forEach((btn) => {
    btn.disabled = disabled;
  });
}

function refreshLockoutUI() {
  if (cooldownTimerId) {
    clearInterval(cooldownTimerId);
    cooldownTimerId = null;
  }

  const { until } = readLockout();
  const remaining = Math.ceil((until - Date.now()) / 1000);

  if (remaining > 0) {
    setKeypadDisabled(true);
    shieldPinMsg.classList.add('is-error');
    shieldPinMsg.textContent = `Trop d'essais. Réessaie dans ${remaining}s`;

    cooldownTimerId = setInterval(() => {
      const rem = Math.ceil((readLockout().until - Date.now()) / 1000);
      if (rem <= 0) {
        clearInterval(cooldownTimerId);
        cooldownTimerId = null;
        setKeypadDisabled(false);
        shieldPinMsg.classList.remove('is-error');
        shieldPinMsg.textContent = 'Entre le code à 6 chiffres';
      } else {
        shieldPinMsg.textContent = `Trop d'essais. Réessaie dans ${rem}s`;
      }
    }, 500);
  } else {
    setKeypadDisabled(false);
    shieldPinMsg.classList.remove('is-error');
    shieldPinMsg.textContent = 'Entre le code à 6 chiffres';
  }
}

function openShieldModal() {
  clearNightTimers(true);
  enteredPin = '';
  isVerifying = false;
  updatePinDots();
  shieldPinView.hidden = false;
  shieldPanelView.hidden = true;
  shieldSyncNote.textContent = '';
  shieldModal.hidden = false;
  refreshLockoutUI();
}

function closeShieldModal() {
  shieldModal.hidden = true;
  enteredPin = '';
  updatePinDots();
  if (cooldownTimerId) {
    clearInterval(cooldownTimerId);
    cooldownTimerId = null;
  }
}

function triggerPinError() {
  const lock = readLockout();
  const nextFails = lock.fails + 1;
  let nextUntil = 0;

  if (nextFails >= 5) {
    nextUntil = Date.now() + 120 * 1000;
  } else if (nextFails >= 3) {
    nextUntil = Date.now() + 30 * 1000;
  }

  writeLockout({ fails: nextFails, until: nextUntil });

  enteredPin = '';
  updatePinDots();
  pinDots.classList.remove('is-shake');
  void pinDots.offsetWidth;
  pinDots.classList.add('is-shake');

  if (navigator.vibrate) {
    try { navigator.vibrate([40, 40, 40]); } catch {}
  }

  if (nextUntil > 0) {
    refreshLockoutUI();
  } else {
    shieldPinMsg.classList.add('is-error');
    shieldPinMsg.textContent = 'Code incorrect';
  }
}

async function handlePinDigit(key) {
  if (isVerifying || shieldModal.hidden || !shieldPinView || shieldPinView.hidden) return;
  if (readLockout().until > Date.now()) return;

  if (key === 'back') {
    enteredPin = enteredPin.slice(0, -1);
    updatePinDots();
    return;
  }

  if (!/^[0-9]$/.test(key) || enteredPin.length >= 6) return;
  enteredPin += key;
  updatePinDots();

  if (enteredPin.length === 6) {
    isVerifying = true;
    const candidate = enteredPin;
    const ok = await verifyPin(candidate);
    isVerifying = false;

    if (ok) {
      writeLockout({ fails: 0, until: 0 });
      shieldPinView.hidden = true;
      shieldPanelView.hidden = false;
      updateShieldPanelUI();
    } else {
      triggerPinError();
    }
  }
}

// 3 taps rapides sur le badge de scans (index.html)
let pillTaps = [];
const TAP_REQUIRED = 3;
const TAP_WINDOW_MS = 1800;

function handleScanPillClick() {
  // Annule immédiatement la redirection auto dès le 1er clic
  clearNightTimers(true);

  const now = Date.now();
  pillTaps = pillTaps.filter((t) => now - t < TAP_WINDOW_MS);
  pillTaps.push(now);

  if (pillTaps.length >= TAP_REQUIRED) {
    pillTaps = [];
    if (navigator.vibrate) {
      try { navigator.vibrate(35); } catch {}
    }
    openShieldModal();
  }
}

// 5 taps rapides sur le cœur depuis l'iframe lou.html
window.addEventListener('message', (event) => {
  if (event.source !== louFrame.contentWindow) return;
  if (event.data && event.data.type === 'shield-open') {
    openShieldModal();
  }
});

// Interactions modale
shieldBackdrop.addEventListener('click', closeShieldModal);
shieldClose.addEventListener('click', closeShieldModal);

shieldKeypad.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-key]');
  if (!btn || btn.disabled) return;
  handlePinDigit(btn.dataset.key);
});

durationGrid.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-duration]');
  if (!btn) return;
  setProtectionMode(btn.dataset.duration);
});

shieldDisableBtn.addEventListener('click', () => {
  setProtectionMode('off');
});

window.addEventListener('keydown', (e) => {
  if (shieldModal.hidden) return;
  if (e.key === 'Escape') {
    closeShieldModal();
  } else if (e.key === 'Backspace') {
    handlePinDigit('back');
  } else if (/^[0-9]$/.test(e.key)) {
    handlePinDigit(e.key);
  }
});

// =========================================================
// COMPTEUR DE SCANS DU JOUR
// =========================================================
function getTodayKey() {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function renderScanCount(count) {
  if (!scanCountText) return;
  const safeCount = Math.max(1, Number(count) || 1);
  const word = safeCount > 1 ? 'scans' : 'scan';
  scanCountText.textContent = `${safeCount} ${word} aujourd'hui`;
}

function getLocalScanCount(todayKey, shouldIncrement) {
  const storageKey = `celib_scans_${todayKey}`;
  const current = parseInt(localStorage.getItem(storageKey) || '0', 10) || 0;
  if (!shouldIncrement) {
    return Math.max(1, current);
  }
  const next = current + 1;
  localStorage.setItem(storageKey, String(next));
  return next;
}

async function initDailyScanCounter() {
  const todayKey = getTodayKey();
  const sessionKey = `celib_scanned_${todayKey}`;
  const alreadyCountedThisSession = sessionStorage.getItem(sessionKey) === '1';

  const host = window.location.hostname;
  const isLocal = !host || host === 'localhost' || host === '127.0.0.1';

  const localValue = getLocalScanCount(todayKey, !alreadyCountedThisSession);
  sessionStorage.setItem(sessionKey, '1');
  renderScanCount(localValue);

  if (isLocal) return;

  const rawNamespace = `${host}${window.location.pathname}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const namespace = rawNamespace || 'celib-apres-22h';
  const action = alreadyCountedThisSession ? 'get' : 'hit';
  const endpoint = `https://abacus.jasoncameron.dev/${action}/${namespace}/scans-${todayKey}`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 2500);

  try {
    const response = await fetch(endpoint, { signal: controller.signal });
    if (!response.ok) return;
    const data = await response.json();
    if (typeof data?.value === 'number') {
      renderScanCount(data.value);
    }
  } catch {
    // Garde silencieusement la valeur locale si le réseau bloque la requête
  } finally {
    clearTimeout(timeoutId);
  }
}

// =========================================================
// LOGIQUE D'HEURE & MODE APERÇU (?mode=after / ?mode=before)
// =========================================================
const urlParams = new URLSearchParams(window.location.search);
const forcedMode = urlParams.get('mode');

let nightRafId = null;
let redirectTimerId = null;
let isNightViewActive = false;
let autoRedirectCancelled = false;

function isAfter22h(now) {
  if (forcedMode === 'after') return true;
  if (forcedMode === 'before') return false;

  const hour = now.getHours();
  return hour >= UNLOCK_HOUR || hour < LOCK_HOUR;
}

function formatTimeRemaining(now) {
  const target = new Date(now);
  target.setHours(UNLOCK_HOUR, 0, 0, 0);

  if (now >= target) {
    target.setDate(target.getDate() + 1);
  }

  const diffSeconds = Math.max(0, Math.floor((target - now) / 1000));
  const hours = Math.floor(diffSeconds / 3600);
  const minutes = Math.floor((diffSeconds % 3600) / 60);
  const seconds = diffSeconds % 60;

  return `${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`;
}

function isMobileDevice() {
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

function goToSnap() {
  if (isProtectionActive) return;

  if (!isMobileDevice()) {
    window.location.href = SNAP_URL;
    return;
  }

  window.location.href = SNAP_DEEP_LINK;

  setTimeout(() => {
    if (document.visibilityState !== 'hidden' && !isProtectionActive) {
      window.location.href = SNAP_URL;
    }
  }, 900);
}

// =========================================================
// AFFICHAGE DES ÉTATS
// =========================================================
function clearNightTimers(cancelAuto = false) {
  if (nightRafId) {
    cancelAnimationFrame(nightRafId);
    nightRafId = null;
  }
  if (redirectTimerId) {
    clearTimeout(redirectTimerId);
    redirectTimerId = null;
  }
  if (cancelAuto) {
    autoRedirectCancelled = true;
  }
}

function waitForPagePainted() {
  const waitLoad =
    document.readyState === 'complete'
      ? Promise.resolve()
      : new Promise((resolve) => {
          const timer = setTimeout(resolve, 1500);
          window.addEventListener(
            'load',
            () => {
              clearTimeout(timer);
              resolve();
            },
            { once: true }
          );
        });

  const waitVisible =
    document.visibilityState === 'visible'
      ? Promise.resolve()
      : new Promise((resolve) => {
          const onVis = () => {
            if (document.visibilityState === 'visible') {
              document.removeEventListener('visibilitychange', onVis);
              resolve();
            }
          };
          document.addEventListener('visibilitychange', onVis);
        });

  const waitTwoFrames = () =>
    new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve))
    );

  return waitLoad.then(() => waitVisible).then(waitTwoFrames);
}

function activateBeforeView(now) {
  if (!isSnapMounted || !viewBefore || !viewAfter) return;
  isNightViewActive = false;
  autoRedirectCancelled = false;
  clearNightTimers();

  body.classList.remove('is-after-22h');
  viewBefore.hidden = false;
  viewAfter.hidden = true;

  btnForceSnap.disabled = false;
  btnForceSnap.classList.remove('is-loading');
  btnForceLabel.textContent = 'Avoir le Snap quand même';

  countdownEl.textContent = formatTimeRemaining(now);
}

function activateAfterView() {
  if (!isSnapMounted || !viewBefore || !viewAfter) return;
  if (isNightViewActive || isProtectionActive || !isShieldResolved) return;
  isNightViewActive = true;
  autoRedirectCancelled = false;
  clearNightTimers();

  // Affiche d'abord la vue à 3s / 0% AVANT de démarrer le décompte
  body.classList.add('is-after-22h');
  viewBefore.hidden = true;
  viewAfter.hidden = false;

  const totalMs = AUTO_REDIRECT_SECONDS * 1000;
  redirectSecondsEl.textContent = String(AUTO_REDIRECT_SECONDS);
  redirectProgressEl.style.transition = 'none';
  redirectProgressEl.style.width = '0%';
  void redirectProgressEl.offsetWidth;
  redirectProgressEl.style.transition = '';

  const myRun = Symbol('night');
  activateAfterView._run = myRun;

  waitForPagePainted().then(() => {
    if (
      activateAfterView._run !== myRun ||
      autoRedirectCancelled ||
      isProtectionActive ||
      !isNightViewActive
    ) {
      return;
    }

    let elapsed = 0;
    let lastTs = performance.now();

    function step(ts) {
      if (
        activateAfterView._run !== myRun ||
        autoRedirectCancelled ||
        isProtectionActive ||
        !isNightViewActive
      ) {
        nightRafId = null;
        return;
      }

      // Clamp dt pour qu'un freeze/lag réseau ne fasse jamais sauter le compte à rebours
      const dt =
        document.visibilityState === 'visible'
          ? Math.min(100, Math.max(0, ts - lastTs))
          : 0;
      lastTs = ts;
      elapsed += dt;

      const progress = Math.min(100, (elapsed / totalMs) * 100);
      const remainingSec = Math.max(0, Math.ceil((totalMs - elapsed) / 1000));

      redirectProgressEl.style.width = `${progress}%`;
      redirectSecondsEl.textContent = String(remainingSec);

      if (elapsed >= totalMs) {
        nightRafId = null;
        goToSnap();
        return;
      }

      nightRafId = requestAnimationFrame(step);
    }

    nightRafId = requestAnimationFrame(step);
  });
}

function updateUI() {
  if (!isShieldResolved) return;

  // Vérifie si une protection temporaire vient d'expirer
  const currentlyActive = isStateEffectivelyActive(shieldState);
  if (currentlyActive !== isProtectionActive) {
    applyShieldView(currentlyActive);
    if (!shieldPanelView.hidden) {
      updateShieldPanelUI();
    }
  }

  if (isProtectionActive || !isSnapMounted) return;

  const now = new Date();
  if (isAfter22h(now)) {
    activateAfterView();
  } else {
    if (isNightViewActive) {
      activateBeforeView(now);
    } else if (countdownEl) {
      countdownEl.textContent = formatTimeRemaining(now);
    }
  }
}

// =========================================================
// ÉVÉNEMENTS
// =========================================================
function handleForceSnapClick() {
  if (!btnForceSnap || btnForceSnap.disabled || isProtectionActive) return;
  btnForceSnap.disabled = true;
  btnForceSnap.classList.add('is-loading');
  btnForceLabel.textContent = 'Redirection...';

  setTimeout(() => {
    goToSnap();
  }, 350);
}

window.addEventListener('pageshow', () => {
  if (!isShieldResolved || isProtectionActive || !isSnapMounted) return;
  isNightViewActive = false;
  clearNightTimers();
  const now = new Date();
  if (isAfter22h(now)) {
    activateAfterView();
  } else {
    activateBeforeView(now);
  }
});

// =========================================================
// INITIALISATION (évite tout flash de la page Snap si protégé)
// =========================================================
async function bootstrap() {
  const localState = readLocalShieldState();
  if (localState) {
    shieldState = localState;
    if (isStateEffectivelyActive(localState)) {
      applyShieldView(true);
    }
  }

  const remoteState = await fetchRemoteShieldState();
  if (remoteState !== null) {
    shieldState = remoteState;
    writeLocalShieldState(remoteState);
  }

  isShieldResolved = true;
  const active = isStateEffectivelyActive(shieldState);
  applyShieldView(active);
  body.classList.remove('is-checking');

  if (!active) {
    updateUI();
  }

  setInterval(updateUI, 1000);
}

bootstrap();
