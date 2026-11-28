/**
 * JG FUEGO & MAR (Tunja) — Terminal de Caja y Meseros (Anti-Fraude)
 */
(function () {
  'use strict';

  const Core = window.FuegoYMarCore;
  if (!Core) return;

  const SESSION_AUTH_KEY = 'fym_staff_unlocked_v1';
  let stampTimer = null;
  let redeemTimer = null;

  const el = {
    toastContainer: document.getElementById('toastContainer'),
    loginGate: document.getElementById('loginGate'),
    staffApp: document.getElementById('staffApp'),
    lockStaffBtn: document.getElementById('lockStaffBtn'),
    staffLoginForm: document.getElementById('staffLoginForm'),
    loginPinInput: document.getElementById('loginPinInput'),
    tabBtns: document.querySelectorAll('.tab-btn'),
    tabPanes: document.querySelectorAll('.tab-pane'),
    stampCardIdInput: document.getElementById('stampCardIdInput'),
    stampNoteInput: document.getElementById('stampNoteInput'),
    generateStampQrBtn: document.getElementById('generateStampQrBtn'),
    stampQrBox: document.getElementById('stampQrBox'),
    stampModeBadge: document.getElementById('stampModeBadge'),
    stampQrRender: document.getElementById('stampQrRender'),
    stampShortCode: document.getElementById('stampShortCode'),
    stampCountdownFill: document.getElementById('stampCountdownFill'),
    stampCountdownText: document.getElementById('stampCountdownText'),
    clearStampQrBtn: document.getElementById('clearStampQrBtn'),
    redeemCardIdInput: document.getElementById('redeemCardIdInput'),
    redeemNoteInput: document.getElementById('redeemNoteInput'),
    generateRedeemQrBtn: document.getElementById('generateRedeemQrBtn'),
    redeemQrBox: document.getElementById('redeemQrBox'),
    redeemQrRender: document.getElementById('redeemQrRender'),
    redeemShortCode: document.getElementById('redeemShortCode'),
    redeemCountdownFill: document.getElementById('redeemCountdownFill'),
    redeemCountdownText: document.getElementById('redeemCountdownText'),
    clearRedeemQrBtn: document.getElementById('clearRedeemQrBtn'),
    publicUrlInput: document.getElementById('publicUrlInput'),
    updatePosterQrBtn: document.getElementById('updatePosterQrBtn'),
    printPosterBtn: document.getElementById('printPosterBtn'),
    posterQrRender: document.getElementById('posterQrRender'),
    posterRewardText: document.getElementById('posterRewardText'),
    statStampsToday: document.getElementById('statStampsToday'),
    statRedeemsToday: document.getElementById('statRedeemsToday'),
    settingsForm: document.getElementById('settingsForm'),
    cfgRewardDesc: document.getElementById('cfgRewardDesc'),
    cfgCooldownHours: document.getElementById('cfgCooldownHours'),
    cfgStaffPin: document.getElementById('cfgStaffPin'),
    exportCsvBtn: document.getElementById('exportCsvBtn'),
    auditTableBody: document.getElementById('auditTableBody')
  };

  function showToast(message, type = 'info') {
    while (el.toastContainer.children.length >= 2) {
      el.toastContainer.firstElementChild.remove();
    }
    const t = document.createElement('div');
    t.className = `toast ${type === 'success' ? 'toast-success' : type === 'error' ? 'toast-error' : type === 'gold' ? 'toast-gold' : ''}`;
    t.textContent = message;
    el.toastContainer.appendChild(t);
    setTimeout(() => {
      t.style.opacity = '0';
      t.style.transition = 'opacity 0.25s ease';
      setTimeout(() => t.remove(), 260);
    }, 3600);
  }

  function renderQrSvg(container, text, cellSize = 6) {
    container.innerHTML = '';
    if (typeof window.qrcode !== 'function') {
      container.textContent = 'Error: librería QR no disponible.';
      return;
    }
    const qr = window.qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    container.innerHTML = qr.createSvgTag({ cellSize, margin: 2, scalable: true });
    const svg = container.querySelector('svg');
    if (svg) {
      svg.style.width = '206px';
      svg.style.height = '206px';
    }
  }

  function setUnlocked(unlocked) {
    el.loginGate.classList.toggle('hidden', unlocked);
    el.staffApp.classList.toggle('hidden', !unlocked);
    el.lockStaffBtn.classList.toggle('hidden', !unlocked);
    if (unlocked) {
      sessionStorage.setItem(SESSION_AUTH_KEY, '1');
      initStaffData();
    } else {
      sessionStorage.removeItem(SESSION_AUTH_KEY);
      clearStampQr();
      clearRedeemQr();
    }
  }

  el.staffLoginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (Core.verifyStaffPin(el.loginPinInput.value)) {
      Core.SoundFX.stamp(true);
      el.loginPinInput.value = '';
      setUnlocked(true);
      showToast('Terminal desbloqueada correctamente.', 'success');
    } else {
      Core.SoundFX.error(true);
      showToast('PIN incorrecto. Verifica el PIN del personal.', 'error');
      el.loginPinInput.value = '';
      el.loginPinInput.focus();
    }
  });

  el.lockStaffBtn.addEventListener('click', () => {
    setUnlocked(false);
    showToast('Terminal de caja bloqueada.', 'info');
  });

  el.tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-tab');
      el.tabBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
      el.tabPanes.forEach((p) => p.classList.toggle('hidden', p.id !== targetId));
      if (targetId === 'tabAudit') renderAudit();
      if (targetId === 'tabPoster') renderPosterQr();
    });
  });

  function clearStampQr() {
    if (stampTimer) clearInterval(stampTimer);
    stampTimer = null;
    el.stampQrBox.classList.add('hidden');
    el.stampQrRender.innerHTML = '';
  }

  el.generateStampQrBtn.addEventListener('click', () => {
    clearStampQr();
    const cardIdRaw = el.stampCardIdInput.value.trim();
    const note = el.stampNoteInput.value.trim();
    const token = Core.createDynamicToken('S', cardIdRaw, note);

    renderQrSvg(el.stampQrRender, token.payload, 6);
    el.stampShortCode.textContent = token.shortCodeFormatted;
    el.stampModeBadge.textContent = token.boundCardId !== '*'
      ? `MODO BLINDADO · EXCLUSIVO PARA FM-${token.boundCardId}`
      : 'MODO RÁPIDO · VIGENCIA 90s (UN SOLO USO)';

    el.stampQrBox.classList.remove('hidden');
    Core.SoundFX.tap(true);

    Core.appendStaffAudit({
      type: 'SELLO',
      cardId: token.boundCardId !== '*' ? `FM-${token.boundCardId}` : 'Abierto (90s)',
      note: note || 'Sin referencia',
      nonce: token.nonce
    });
    renderAudit();

    const startMs = Date.now();
    const totalMs = token.ttlSeconds * 1000;

    function updateCountdown() {
      const elapsed = Date.now() - startMs;
      const leftMs = Math.max(0, totalMs - elapsed);
      const leftSec = Math.ceil(leftMs / 1000);
      const pct = Math.max(0, (leftMs / totalMs) * 100);
      el.stampCountdownFill.style.width = `${pct}%`;

      if (leftSec <= 0) {
        clearStampQr();
        showToast('El código QR expiró automáticamente por seguridad.', 'info');
      } else {
        el.stampCountdownText.textContent = `Expira automáticamente en ${leftSec}s`;
      }
    }

    updateCountdown();
    stampTimer = setInterval(updateCountdown, 300);
  });

  el.clearStampQrBtn.addEventListener('click', () => {
    clearStampQr();
    el.stampCardIdInput.value = '';
    el.stampNoteInput.value = '';
    Core.SoundFX.stamp(true);
    showToast('QR retirado de pantalla. Listo para la siguiente atención.', 'success');
  });

  function clearRedeemQr() {
    if (redeemTimer) clearInterval(redeemTimer);
    redeemTimer = null;
    el.redeemQrBox.classList.add('hidden');
    el.redeemQrRender.innerHTML = '';
  }

  el.generateRedeemQrBtn.addEventListener('click', () => {
    clearRedeemQr();
    const cardIdRaw = el.redeemCardIdInput.value.trim();
    const note = el.redeemNoteInput.value.trim();
    const token = Core.createDynamicToken('R', cardIdRaw, note || 'Cortesía cuarta visita');

    renderQrSvg(el.redeemQrRender, token.payload, 6);
    el.redeemShortCode.textContent = token.shortCodeFormatted;
    el.redeemQrBox.classList.remove('hidden');
    Core.SoundFX.reward(true);

    Core.appendStaffAudit({
      type: 'CANJE',
      cardId: token.boundCardId !== '*' ? `FM-${token.boundCardId}` : 'Cliente 4/4',
      note: note || 'Cortesía entregada',
      nonce: token.nonce
    });
    renderAudit();

    const startMs = Date.now();
    const totalMs = token.ttlSeconds * 1000;

    function updateCountdown() {
      const elapsed = Date.now() - startMs;
      const leftMs = Math.max(0, totalMs - elapsed);
      const leftSec = Math.ceil(leftMs / 1000);
      const pct = Math.max(0, (leftMs / totalMs) * 100);
      el.redeemCountdownFill.style.width = `${pct}%`;

      if (leftSec <= 0) {
        clearRedeemQr();
        showToast('El código QR de canje expiró automáticamente.', 'info');
      } else {
        el.redeemCountdownText.textContent = `Expira automáticamente en ${leftSec}s`;
      }
    }

    updateCountdown();
    redeemTimer = setInterval(updateCountdown, 300);
  });

  el.clearRedeemQrBtn.addEventListener('click', () => {
    clearRedeemQr();
    el.redeemCardIdInput.value = '';
    el.redeemNoteInput.value = '';
    showToast('Canje finalizado y pantalla despejada.', 'gold');
  });

  function getDefaultPublicCardUrl() {
    try {
      const url = new URL('./index.html', window.location.href);
      return url.href;
    } catch (_) {
      return 'https://fuegoymartunja.netlify.app/';
    }
  }

  function renderPosterQr() {
    const cfg = Core.getConfig();
    el.posterRewardText.textContent = cfg.rewardDescription;
    const url = el.publicUrlInput.value.trim() || getDefaultPublicCardUrl();
    renderQrSvg(el.posterQrRender, url, 5);
  }

  el.updatePosterQrBtn.addEventListener('click', () => {
    renderPosterQr();
    showToast('QR de mesa actualizado correctamente.', 'success');
  });

  el.printPosterBtn.addEventListener('click', () => {
    renderPosterQr();
    window.print();
  });

  function renderAudit() {
    const list = Core.loadStaffAudit();
    const todayStr = new Date().toISOString().slice(0, 10);
    let stampsToday = 0;
    let redeemsToday = 0;

    list.forEach((item) => {
      if ((item.dateIso || '').startsWith(todayStr)) {
        if (item.type === 'SELLO') stampsToday++;
        if (item.type === 'CANJE' || item.type === 'CANJE PREMIO') redeemsToday++;
      }
    });

    el.statStampsToday.textContent = String(stampsToday);
    el.statRedeemsToday.textContent = String(redeemsToday);

    if (list.length === 0) {
      el.auditTableBody.innerHTML = '<tr><td colspan="4" style="opacity:0.62;">Sin movimientos registrados aún.</td></tr>';
      return;
    }

    el.auditTableBody.innerHTML = list.slice(0, 40).map((row) => `
      <tr>
        <td>${Core.formatDateEs(row.dateIso)}</td>
        <td><strong style="color:${row.type.startsWith('CANJE') ? '#DCBA6D' : '#8AB3D1'}">${row.type}</strong></td>
        <td>${row.cardId || '—'}</td>
        <td>${row.note || '—'}</td>
      </tr>
    `).join('');
  }

  el.settingsForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const rewardDescription = el.cfgRewardDesc.value.trim();
    const cooldownHours = Math.max(0, parseInt(el.cfgCooldownHours.value, 10) || 0);
    const staffPin = el.cfgStaffPin.value.trim();

    if (!rewardDescription || staffPin.length < 4) {
      showToast('Completa la descripción de la cortesía y un PIN de al menos 4 dígitos.', 'error');
      return;
    }

    Core.saveCustomConfig({ rewardDescription, cooldownHours, staffPin });
    renderPosterQr();
    showToast('Ajustes guardados correctamente.', 'success');
  });

  el.exportCsvBtn.addEventListener('click', () => {
    const list = Core.loadStaffAudit();
    if (list.length === 0) {
      showToast('Aún no hay registros disponibles para exportar.', 'info');
      return;
    }
    const headers = ['Fecha', 'Tipo', 'ID_Tarjeta', 'Referencia', 'Token_Nonce'];
    const rows = list.map((r) => [
      r.dateIso || '',
      r.type || '',
      r.cardId || '',
      `"${String(r.note || '').replace(/"/g, '""')}"`,
      r.nonce || ''
    ].join(','));
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fuego-y-mar-tunja-auditoria-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Archivo CSV descargado.', 'success');
  });

  function initStaffData() {
    const cfg = Core.getConfig();
    el.cfgRewardDesc.value = cfg.rewardDescription;
    el.cfgCooldownHours.value = String(cfg.cooldownHours);
    el.cfgStaffPin.value = cfg.staffPin;
    if (!el.publicUrlInput.value) {
      el.publicUrlInput.value = getDefaultPublicCardUrl();
    }
    renderPosterQr();
    renderAudit();
  }

  if (sessionStorage.getItem(SESSION_AUTH_KEY) === '1') {
    setUnlocked(true);
  }
})();
