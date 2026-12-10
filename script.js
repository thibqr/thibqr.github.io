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
// ÉLÉMENTS DU DOM
// =========================================================
const body = document.body;
const scanCountText = document.getElementById('scan-count-text');
const viewBefore = document.getElementById('view-before');
const viewAfter = document.getElementById('view-after');
const countdownEl = document.getElementById('countdown-timer');
const btnForceSnap = document.getElementById('btn-force-snap');
const btnForceLabel = document.getElementById('btn-force-label');
const btnDirectSnap = document.getElementById('btn-direct-snap');
const redirectSecondsEl = document.getElementById('redirect-seconds');
const redirectProgressEl = document.getElementById('redirect-progress');

btnDirectSnap.href = SNAP_URL;

// =========================================================
// COMPTEUR DE SCANS DU JOUR
// =========================================================
function pad(value) {
  return String(value).padStart(2, '0');
}

function getTodayKey() {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function renderScanCount(count) {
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

  // Affichage immédiat avec le stockage local pour éviter tout flash vide
  const localValue = getLocalScanCount(todayKey, !alreadyCountedThisSession);
  sessionStorage.setItem(sessionKey, '1');
  renderScanCount(localValue);

  if (isLocal) return;

  // Sur GitHub Pages (github.io), synchronise un compteur global partagé par jour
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
    // Garde silencieusement la valeur locale si le réseau ou un bloqueur bloque la requête
  } finally {
    clearTimeout(timeoutId);
  }
}

// =========================================================
// LOGIQUE D'HEURE & MODE APERÇU (?mode=after / ?mode=before)
// =========================================================
const urlParams = new URLSearchParams(window.location.search);
const forcedMode = urlParams.get('mode');

let nightIntervalId = null;
let redirectTimerId = null;
let isNightViewActive = false;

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
  if (!isMobileDevice()) {
    window.location.href = SNAP_URL;
    return;
  }

  // Tente d'ouvrir directement l'app Snapchat sur iOS / Android
  window.location.href = SNAP_DEEP_LINK;

  // Repli vers le lien web si l'app n'est pas installée ou si le navigateur bloque
  setTimeout(() => {
    if (document.visibilityState !== 'hidden') {
      window.location.href = SNAP_URL;
    }
  }, 900);
}

// =========================================================
// AFFICHAGE DES ÉTATS
// =========================================================
function clearNightTimers() {
  if (nightIntervalId) {
    clearInterval(nightIntervalId);
    nightIntervalId = null;
  }
  if (redirectTimerId) {
    clearTimeout(redirectTimerId);
    redirectTimerId = null;
  }
}

function activateBeforeView(now) {
  isNightViewActive = false;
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
  if (isNightViewActive) return;
  isNightViewActive = true;
  clearNightTimers();

  body.classList.add('is-after-22h');
  viewBefore.hidden = true;
  viewAfter.hidden = false;

  const totalMs = AUTO_REDIRECT_SECONDS * 1000;
  const startedAt = Date.now();

  redirectSecondsEl.textContent = String(AUTO_REDIRECT_SECONDS);
  redirectProgressEl.style.width = '0%';

  // Animation fluide de la barre + décompte des secondes
  nightIntervalId = setInterval(() => {
    const elapsed = Date.now() - startedAt;
    const progress = Math.min(100, (elapsed / totalMs) * 100);
    const remainingSec = Math.max(0, Math.ceil((totalMs - elapsed) / 1000));

    redirectProgressEl.style.width = `${progress}%`;
    redirectSecondsEl.textContent = String(remainingSec);

    if (elapsed >= totalMs) {
      clearInterval(nightIntervalId);
      nightIntervalId = null;
    }
  }, 50);

  redirectTimerId = setTimeout(() => {
    goToSnap();
  }, totalMs);
}

function updateUI() {
  const now = new Date();

  if (isAfter22h(now)) {
    activateAfterView();
  } else {
    if (isNightViewActive) {
      activateBeforeView(now);
    } else {
      countdownEl.textContent = formatTimeRemaining(now);
    }
  }
}

// =========================================================
// ÉVÉNEMENTS
// =========================================================
btnForceSnap.addEventListener('click', () => {
  if (btnForceSnap.disabled) return;
  btnForceSnap.disabled = true;
  btnForceSnap.classList.add('is-loading');
  btnForceLabel.textContent = 'Redirection...';

  setTimeout(() => {
    goToSnap();
  }, 350);
});

btnDirectSnap.addEventListener('click', () => {
  clearNightTimers();
});

// Réinitialise proprement si l'utilisateur revient avec le bouton Retour du téléphone
window.addEventListener('pageshow', () => {
  isNightViewActive = false;
  clearNightTimers();
  const now = new Date();
  if (isAfter22h(now)) {
    activateAfterView();
  } else {
    activateBeforeView(now);
  }
});

// Lancement initial + tick chaque seconde
initDailyScanCounter();
updateUI();
setInterval(updateUI, 1000);
