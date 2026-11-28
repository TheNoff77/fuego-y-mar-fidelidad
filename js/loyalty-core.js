/**
 * JG FUEGO & MAR (Tunja) — Motor de Tarjeta de Fidelidad & Seguridad Anti-Fraude
 * -----------------------------------------------------------------------------
 * Funciona 100% en el navegador (sin costo de servidor) usando HMAC-SHA256 puro
 * en JavaScript para validar tokens dinámicos de 90 segundos, códigos de 6 dígitos,
 * vinculación a ID de tarjeta y bloqueo anti-abuso (cooldown + nonces de un solo uso).
 */

(function (global) {
  'use strict';

  // =========================================================================
  // CONFIGURACIÓN DEL NEGOCIO (Personaliza aquí antes de subir a internet)
  // =========================================================================
  const DEFAULT_CONFIG = {
    businessName: 'JG Fuego & Mar',
    subtitle: 'Parrilla & Mariscos · Cátering & Eventos',
    tagline: 'El Sabor del Mar en Boyacá',
    location: 'C.C. Boulevard, Local 131-132 · Tunja',
    instagramHandle: '@fuegoymartunja',
    instagramUrl: 'https://www.instagram.com/fuegoymartunja/',
    whatsappNumber: '573125749679', // +57 312 574 9679
    totalStamps: 4,
    rewardTitle: 'Cortesía Fuego & Mar',
    rewardDescription: 'Entrada de mariscos, cóctel de la casa o 20% de descuento en tu cuarta visita.',
    minPurchaseText: 'Válido por consumos desde $40.000 COP en mesa o para llevar.',
    // Clave secreta criptográfica (cámbiala por una frase secreta propia antes de publicar)
    secretKey: 'FUEGO-Y-MAR-TUNJA-BOULEVARD-131-SECRET-2026',
    // PIN de 4 dígitos para meseros/cajeros (cámbialo antes de publicar)
    staffPin: '2026',
    // Duración de cada QR dinámico de caja en segundos
    tokenTtlSeconds: 90,
    // Tiempo mínimo entre sellos en el mismo dispositivo (horas). Evita re-escaneos en la misma visita.
    cooldownHours: 4,
    // Datos de cada una de las 4 pegatinas coleccionables
    stampsMeta: [
      { id: 1, roman: 'I', title: 'Primera Visita', subtitle: 'Pegatina Ancla', icon: 'anchor' },
      { id: 2, roman: 'II', title: 'Segunda Visita', subtitle: 'Pegatina Concha', icon: 'shell' },
      { id: 3, roman: 'III', title: 'Tercera Visita', subtitle: 'Pegatina Brasa', icon: 'flame' },
      { id: 4, roman: 'IV', title: 'Cuarta Visita', subtitle: 'Bonificación', icon: 'crown', isReward: true }
    ]
  };

  const STORAGE_KEYS = {
    CLIENT_STATE: 'fym_tunja_loyalty_client_v1',
    STAFF_AUDIT: 'fym_tunja_loyalty_staff_audit_v1',
    CUSTOM_CONFIG: 'fym_tunja_loyalty_custom_cfg_v1'
  };

  // =========================================================================
  // SHA-256 & HMAC-SHA256 (Implementación pura FIPS 180-4, funciona en file:// y https://)
  // =========================================================================
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ]);

  function utf8ToBytes(str) {
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(str);
    }
    const bytes = [];
    for (let i = 0; i < str.length; i++) {
      let c = str.charCodeAt(i);
      if (c < 0x80) bytes.push(c);
      else if (c < 0x800) bytes.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      else bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    }
    return new Uint8Array(bytes);
  }

  function sha256Bytes(msgBytes) {
    const bitLen = msgBytes.length * 8;
    const withOne = msgBytes.length + 1;
    const padZero = (64 - ((withOne + 8) % 64)) % 64;
    const totalLen = withOne + padZero + 8;
    const buf = new Uint8Array(totalLen);
    buf.set(msgBytes, 0);
    buf[msgBytes.length] = 0x80;

    const view = new DataView(buf.buffer);
    view.setUint32(totalLen - 8, Math.floor(bitLen / 0x100000000), false);
    view.setUint32(totalLen - 4, bitLen >>> 0, false);

    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;

    const w = new Uint32Array(64);

    for (let offset = 0; offset < totalLen; offset += 64) {
      for (let i = 0; i < 16; i++) {
        w[i] = view.getUint32(offset + i * 4, false);
      }
      for (let i = 16; i < 64; i++) {
        const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3);
        const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }

      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;

      for (let i = 0; i < 64; i++) {
        const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        const ch = (e & f) ^ (~e & g);
        const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
        const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) >>> 0;

        h = g; g = f; f = e; e = (d + temp1) >>> 0;
        d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
      }

      h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
    }

    const out = new Uint8Array(32);
    const outView = new DataView(out.buffer);
    [h0, h1, h2, h3, h4, h5, h6, h7].forEach((v, idx) => outView.setUint32(idx * 4, v, false));
    return out;
  }

  function hmacSha256Hex(keyStr, msgStr) {
    let keyBytes = utf8ToBytes(keyStr);
    if (keyBytes.length > 64) keyBytes = sha256Bytes(keyBytes);

    const oKeyPad = new Uint8Array(64);
    const iKeyPad = new Uint8Array(64);
    for (let i = 0; i < 64; i++) {
      const kb = i < keyBytes.length ? keyBytes[i] : 0;
      oKeyPad[i] = kb ^ 0x5c;
      iKeyPad[i] = kb ^ 0x36;
    }

    const msgBytes = utf8ToBytes(msgStr);
    const inner = new Uint8Array(64 + msgBytes.length);
    inner.set(iKeyPad, 0);
    inner.set(msgBytes, 64);
    const innerHash = sha256Bytes(inner);

    const outer = new Uint8Array(64 + 32);
    outer.set(oKeyPad, 0);
    outer.set(innerHash, 64);
    const finalHash = sha256Bytes(outer);

    let hex = '';
    for (let i = 0; i < finalHash.length; i++) {
      hex += finalHash[i].toString(16).padStart(2, '0');
    }
    return hex;
  }

  // =========================================================================
  // CONFIGURACIÓN ACTIVA (combina defaults + overrides locales del dueño)
  // =========================================================================
  function getConfig() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.CUSTOM_CONFIG) || 'null');
      if (saved && typeof saved === 'object') {
        return Object.assign({}, DEFAULT_CONFIG, saved);
      }
    } catch (_) { /* ignore */ }
    return Object.assign({}, DEFAULT_CONFIG);
  }

  function saveCustomConfig(partial) {
    const current = getConfig();
    const merged = Object.assign({}, current, partial);
    localStorage.setItem(STORAGE_KEYS.CUSTOM_CONFIG, JSON.stringify(merged));
    return merged;
  }

  function resetCustomConfig() {
    localStorage.removeItem(STORAGE_KEYS.CUSTOM_CONFIG);
    return getConfig();
  }

  // =========================================================================
  // UTILIDADES DE ID Y NONCES
  // =========================================================================
  const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  function randomCode(len) {
    let out = '';
    const arr = new Uint8Array(len);
    if (global.crypto && global.crypto.getRandomValues) {
      global.crypto.getRandomValues(arr);
    } else {
      for (let i = 0; i < len; i++) arr[i] = Math.floor(Math.random() * 256);
    }
    for (let i = 0; i < len; i++) {
      out += ALPHABET[arr[i] % ALPHABET.length];
    }
    return out;
  }

  function normalizeCardId(input) {
    if (!input) return '*';
    const clean = String(input).toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!clean) return '*';
    return clean.startsWith('FM') && clean.length === 6 ? clean.slice(2) : clean.slice(0, 6);
  }

  function formatCardIdDisplay(rawId) {
    return 'FM-' + rawId;
  }

  // =========================================================================
  // MOTOR DE TOKENS DINÁMICOS ANTI-FRAUDE (QR + CÓDIGO DE 6 DÍGITOS)
  // =========================================================================
  function generateShortCode(action, bucket, boundCardId, secretKey) {
    const target = boundCardId && boundCardId !== '*' ? boundCardId : '*';
    const hash = hmacSha256Hex(secretKey, `FYM-CODE|${action}|${bucket}|${target}`);
    const num = parseInt(hash.slice(0, 8), 16) % 1000000;
    return String(num).padStart(6, '0');
  }

  /**
   * Genera un token firmado válido por tokenTtlSeconds (90s por defecto).
   * @param {'S'|'R'} action 'S' = Sello de compra, 'R' = Canje de premio
   * @param {string} boundCardIdInput ID de tarjeta del cliente (ej. "7K3A") o vacío para modo rápido
   * @param {string} note Nota opcional (N° factura o mesa)
   */
  function createDynamicToken(action, boundCardIdInput, note) {
    const cfg = getConfig();
    const nowSec = Math.floor(Date.now() / 1000);
    const nonce = randomCode(6);
    const bound = normalizeCardId(boundCardIdInput);
    const safeNote = (note || '').replace(/[|]/g, '').trim().slice(0, 18);
    const base = `FM1|${action}|${nowSec}|${nonce}|${bound}|${safeNote}`;
    const sig = hmacSha256Hex(cfg.secretKey, base).slice(0, 12).toUpperCase();
    const payload = `${base}|${sig}`;

    const ttl = cfg.tokenTtlSeconds || 90;
    const bucket = Math.floor(nowSec / ttl);
    const shortCode = generateShortCode(action, bucket, bound, cfg.secretKey);

    return {
      payload,
      shortCode,
      shortCodeFormatted: `${shortCode.slice(0, 3)}-${shortCode.slice(3)}`,
      action,
      nonce,
      boundCardId: bound,
      note: safeNote,
      issuedAtSec: nowSec,
      expiresAtSec: nowSec + ttl,
      ttlSeconds: ttl
    };
  }

  /**
   * Valida un QR escaneado (o cadena de token) en la tarjeta del cliente.
   */
  function verifyTokenPayload(rawPayload, clientState) {
    const cfg = getConfig();
    const trimmed = (rawPayload || '').trim();

    if (!trimmed.startsWith('FM1|')) {
      return { ok: false, reason: 'INVALID_FORMAT', message: 'Este código QR no corresponde a un sello de caja de Fuego & Mar.' };
    }

    const parts = trimmed.split('|');
    if (parts.length !== 7) {
      return { ok: false, reason: 'INVALID_FORMAT', message: 'El formato del QR es inválido o está incompleto.' };
    }

    const [prefix, action, tsStr, nonce, bound, note, sig] = parts;
    const base = `${prefix}|${action}|${tsStr}|${nonce}|${bound}|${note}`;
    const expectedSig = hmacSha256Hex(cfg.secretKey, base).slice(0, 12).toUpperCase();

    if (sig.toUpperCase() !== expectedSig) {
      return { ok: false, reason: 'BAD_SIGNATURE', message: 'Firma de seguridad inválida. Solicita un nuevo QR en caja.' };
    }

    const tsSec = parseInt(tsStr, 10);
    const nowSec = Math.floor(Date.now() / 1000);
    const maxAge = (cfg.tokenTtlSeconds || 90) + 15; // 15s de margen de reloj

    if (isNaN(tsSec) || nowSec - tsSec > maxAge) {
      return { ok: false, reason: 'EXPIRED', message: 'Este QR ya expiró (dura 90 segundos). Pide al cajero generar uno nuevo.' };
    }
    if (tsSec - nowSec > 45) {
      return { ok: false, reason: 'CLOCK_SKEW', message: 'La hora de tu celular está desfasada. Verifica tu reloj o usa el sello con mesero.' };
    }

    if (bound !== '*' && bound !== clientState.cardId) {
      return {
        ok: false,
        reason: 'WRONG_CARD',
        message: `Este QR es exclusivo para la tarjeta FM-${bound}. Tu tarjeta es FM-${clientState.cardId}.`
      };
    }

    if (clientState.usedNonces.includes(nonce)) {
      return { ok: false, reason: 'REPLAY', message: 'Este sello QR ya fue utilizado anteriormente y no puede repetirse.' };
    }

    return {
      ok: true,
      action,
      nonce,
      note,
      boundCardId: bound,
      issuedAtSec: tsSec
    };
  }

  /**
   * Valida el código corto de 6 dígitos (respaldo sin cámara).
   */
  function verifyShortCode(inputCode, expectedAction, clientState) {
    const cfg = getConfig();
    const digits = String(inputCode || '').replace(/\D/g, '');
    if (digits.length !== 6) {
      return { ok: false, reason: 'INVALID_FORMAT', message: 'Ingresa los 6 dígitos exactos que te muestra caja.' };
    }

    const ttl = cfg.tokenTtlSeconds || 90;
    const nowSec = Math.floor(Date.now() / 1000);
    const currentBucket = Math.floor(nowSec / ttl);
    const bucketsToCheck = [currentBucket, currentBucket - 1];
    const targetsToCheck = [clientState.cardId, '*'];

    for (const b of bucketsToCheck) {
      for (const target of targetsToCheck) {
        const expected = generateShortCode(expectedAction, b, target, cfg.secretKey);
        if (digits === expected) {
          const replayKey = `CODE-${expectedAction}-${b}-${target}`;
          if (clientState.usedNonces.includes(replayKey)) {
            return { ok: false, reason: 'REPLAY', message: 'Este código de 6 dígitos ya fue utilizado. Espera uno nuevo en caja.' };
          }
          return {
            ok: true,
            action: expectedAction,
            nonce: replayKey,
            note: target === '*' ? 'Código Caja' : 'Código Exclusivo',
            boundCardId: target
          };
        }
      }
    }

    return { ok: false, reason: 'INVALID_CODE', message: 'Código incorrecto o expirado. Verifica los 6 dígitos en la pantalla de caja.' };
  }

  function verifyStaffPin(pinInput) {
    const cfg = getConfig();
    return String(pinInput || '').trim() === String(cfg.staffPin);
  }

  // =========================================================================
  // ESTADO DE LA TARJETA DEL CLIENTE (localStorage)
  // =========================================================================
  function createInitialClientState() {
    return {
      cardId: randomCode(4),
      customerName: '',
      stamps: [], // [{ index, dateIso, method, note, nonce }]
      usedNonces: [],
      lastStampAt: 0,
      completedCycles: 0,
      totalLifetimeVisits: 0,
      rewardCode: null,
      rewardUnlockedAt: null,
      history: [],
      soundEnabled: true,
      createdAt: new Date().toISOString()
    };
  }

  function loadClientState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.CLIENT_STATE);
      if (!raw) {
        const fresh = createInitialClientState();
        saveClientState(fresh);
        return fresh;
      }
      const parsed = JSON.parse(raw);
      return Object.assign(createInitialClientState(), parsed);
    } catch (_) {
      const fresh = createInitialClientState();
      saveClientState(fresh);
      return fresh;
    }
  }

  function saveClientState(state) {
    // Limitar usedNonces a los últimos 120 registros para no inflar storage
    if (state.usedNonces && state.usedNonces.length > 120) {
      state.usedNonces = state.usedNonces.slice(-120);
    }
    localStorage.setItem(STORAGE_KEYS.CLIENT_STATE, JSON.stringify(state));
  }

  function getCooldownRemainingMs(state) {
    const cfg = getConfig();
    const cooldownMs = (Number(cfg.cooldownHours) || 0) * 3600 * 1000;
    if (cooldownMs <= 0 || !state.lastStampAt) return 0;
    const elapsed = Date.now() - state.lastStampAt;
    return Math.max(0, cooldownMs - elapsed);
  }

  function formatDurationShort(ms) {
    const totalMin = Math.ceil(ms / 60000);
    const hrs = Math.floor(totalMin / 60);
    const mins = totalMin % 60;
    if (hrs > 0 && mins > 0) return `${hrs}h ${mins}min`;
    if (hrs > 0) return `${hrs}h`;
    return `${mins} min`;
  }

  function getVipTier(completedCycles, totalVisits) {
    if (completedCycles >= 3 || totalVisits >= 12) {
      return { name: 'Socio Almirante', badge: 'Nivel Almirante', level: 3 };
    }
    if (completedCycles >= 1 || totalVisits >= 4) {
      return { name: 'Socio Capitán', badge: 'Nivel Capitán', level: 2 };
    }
    return { name: 'Socio Navegante', badge: 'Nivel Navegante', level: 1 };
  }

  /**
   * Aplica un sello ya verificado a la tarjeta del cliente.
   */
  function applyVerifiedStamp(state, meta) {
    const cfg = getConfig();
    if (state.stamps.length >= cfg.totalStamps) {
      return {
        ok: false,
        reason: 'REWARD_PENDING',
        message: '¡Ya completaste tus 4 sellos! Canjea tu bonificación en caja para iniciar una nueva tarjeta.'
      };
    }

    if (!meta.bypassCooldown) {
      const rem = getCooldownRemainingMs(state);
      if (rem > 0) {
        return {
          ok: false,
          reason: 'COOLDOWN',
          message: `Protección anti-duplicado activa: ya recibiste un sello en esta visita. Disponible nuevamente en ${formatDurationShort(rem)}.`
        };
      }
    }

    const nextIndex = state.stamps.length + 1;
    const nowIso = new Date().toISOString();
    const stampRecord = {
      index: nextIndex,
      dateIso: nowIso,
      method: meta.method || 'QR Dinámico',
      note: meta.note || '',
      nonce: meta.nonce || ''
    };

    state.stamps.push(stampRecord);
    if (meta.nonce) state.usedNonces.push(meta.nonce);
    state.lastStampAt = Date.now();
    state.totalLifetimeVisits += 1;

    let unlockedReward = false;
    if (state.stamps.length >= cfg.totalStamps) {
      unlockedReward = true;
      state.rewardCode = `PREMIO-${state.cardId}-${randomCode(3)}`;
      state.rewardUnlockedAt = nowIso;
    }

    state.history.unshift({
      type: unlockedReward ? 'REWARD_UNLOCKED' : 'STAMP',
      stampNumber: nextIndex,
      dateIso: nowIso,
      note: meta.note || meta.method || 'Visita registrada'
    });
    state.history = state.history.slice(0, 30);

    saveClientState(state);

    return {
      ok: true,
      stampIndex: nextIndex,
      unlockedReward,
      rewardCode: state.rewardCode,
      state
    };
  }

  /**
   * Canjea el premio (4ª compra) validado por caja y reinicia los 4 espacios.
   */
  function applyVerifiedRedemption(state, meta) {
    const cfg = getConfig();
    if (state.stamps.length < cfg.totalStamps) {
      return { ok: false, message: 'Aún faltan sellos para desbloquear la bonificación.' };
    }

    const nowIso = new Date().toISOString();
    const redeemedCode = state.rewardCode || `PREMIO-${state.cardId}`;

    if (meta.nonce) state.usedNonces.push(meta.nonce);
    state.completedCycles += 1;
    state.stamps = [];
    state.rewardCode = null;
    state.rewardUnlockedAt = null;
    state.lastStampAt = 0; // Permite que en su próxima visita empiece limpio

    state.history.unshift({
      type: 'REDEEMED',
      code: redeemedCode,
      dateIso: nowIso,
      note: meta.note || 'Bonificación canjeada en caja'
    });
    state.history = state.history.slice(0, 30);

    saveClientState(state);
    return { ok: true, redeemedCode, state };
  }

  // =========================================================================
  // REGISTRO DE AUDITORÍA DE CAJA (caja.html)
  // =========================================================================
  function loadStaffAudit() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.STAFF_AUDIT) || '[]');
    } catch (_) {
      return [];
    }
  }

  function appendStaffAudit(entry) {
    const list = loadStaffAudit();
    list.unshift(Object.assign({ dateIso: new Date().toISOString() }, entry));
    const trimmed = list.slice(0, 200);
    localStorage.setItem(STORAGE_KEYS.STAFF_AUDIT, JSON.stringify(trimmed));
    return trimmed;
  }

  // =========================================================================
  // SINTETIZADOR DE AUDIO MARINO & TÁCTIL (Web Audio API, sin archivos MP3)
  // =========================================================================
  let audioCtx = null;

  function ensureAudio() {
    const Ctx = global.AudioContext || global.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }

  const SoundFX = {
    tap(enabled) {
      if (!enabled) return;
      const ctx = ensureAudio();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(860, now + 0.08);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.13);
    },

    stamp(enabled) {
      if (!enabled) return;
      const ctx = ensureAudio();
      if (!ctx) return;
      const now = ctx.currentTime;
      // Golpe suave de sello + acorde marino brillante
      const notes = [392.0, 523.25, 659.25];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = idx === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.055);
        gain.gain.setValueAtTime(0.001, now + idx * 0.055);
        gain.gain.linearRampToValueAtTime(0.09, now + idx * 0.055 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.42);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.055);
        osc.stop(now + idx * 0.055 + 0.45);
      });
    },

    reward(enabled) {
      if (!enabled) return;
      const ctx = ensureAudio();
      if (!ctx) return;
      const now = ctx.currentTime;
      const fanfare = [523.25, 659.25, 783.99, 1046.5];
      fanfare.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const t = now + idx * 0.09;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.11, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.75);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.78);
      });
    },

    error(enabled) {
      if (!enabled) return;
      const ctx = ensureAudio();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(210, now);
      osc.frequency.linearRampToValueAtTime(150, now + 0.18);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.22);
    }
  };

  function vibrate(pattern) {
    if (navigator && typeof navigator.vibrate === 'function') {
      try { navigator.vibrate(pattern); } catch (_) { /* ignore */ }
    }
  }

  function formatDateEs(iso) {
    try {
      const d = new Date(iso);
      return d.toLocaleDateString('es-CO', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
    } catch (_) {
      return '';
    }
  }

  global.FuegoYMarCore = {
    DEFAULT_CONFIG,
    getConfig,
    saveCustomConfig,
    resetCustomConfig,
    hmacSha256Hex,
    randomCode,
    normalizeCardId,
    formatCardIdDisplay,
    createDynamicToken,
    verifyTokenPayload,
    verifyShortCode,
    verifyStaffPin,
    loadClientState,
    saveClientState,
    getCooldownRemainingMs,
    formatDurationShort,
    getVipTier,
    applyVerifiedStamp,
    applyVerifiedRedemption,
    loadStaffAudit,
    appendStaffAudit,
    SoundFX,
    vibrate,
    formatDateEs
  };
})(window);
