/**
 * JG FUEGO & MAR (Tunja) — Tarjeta Editorial con Pegatinas Táctiles & Escáner QR
 */
(function () {
  'use strict';

  const Core = window.FuegoYMarCore;
  if (!Core) return;

  let cfg = Core.getConfig();
  let state = Core.loadClientState();
  let currentModalMode = 'S'; // 'S' = Sello, 'R' = Canje premio
  let scannerStream = null;
  let scannerRaf = null;
  let isScanning = false;

  // Ángulos orgánicos sutiles de pegatina colocada a mano
  const STICKER_ANGLES = ['-2.1deg', '1.7deg', '-1.4deg', '1.1deg'];

  // =========================================================================
  // EMBLEMAS SVG FINOS (MARINOS Y DE PARRILLA) PARA LAS 4 PEGATINAS
  // =========================================================================
  const STAMP_ICONS = {
    anchor: `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="5" r="2.6"></circle>
        <line x1="12" y1="21" x2="12" y2="7.6"></line>
        <line x1="8.5" y1="10.5" x2="15.5" y2="10.5"></line>
        <path d="M5 13H3a9 9 0 0 0 18 0h-2"></path>
      </svg>`,
    shell: `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 19.5c5.4 0 8.8-3.4 8.8-7.8C20.8 7 16.9 4.2 12 4.2S3.2 7 3.2 11.7c0 4.4 3.4 7.8 8.8 7.8z"></path>
        <path d="M12 19.5V4.2"></path>
        <path d="M12 19.5L7.4 6"></path>
        <path d="M12 19.5L16.6 6"></path>
        <path d="M12 19.5L4.8 10.6"></path>
        <path d="M12 19.5l7.2-8.9"></path>
        <path d="M9 19.5h6"></path>
      </svg>`,
    flame: `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 2.6c.45 4-3.3 5.5-3.3 9.4a5.2 5.2 0 0 0 10.4 0c0-3-1.9-5.1-3.1-6.6-.4 1.5-1.4 2.2-2.1 2.2-.3-2.1-.8-3.8-1.9-5z"></path>
        <path d="M3.5 19.8c2.4-1.3 5.2-1.3 7.6 0 2.4 1.3 5.2 1.3 7.6 0"></path>
      </svg>`,
    crown: `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">
        <path d="M3 16.5L5 7.5l4.6 3.8L12 5.5l2.4 5.8L19 7.5l2 9H3z"></path>
        <line x1="4.5" y1="20" x2="19.5" y2="20"></line>
      </svg>`
  };

  const CHECK_SVG = `
    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <polyline points="20 6 9 17 4 12"></polyline>
    </svg>`;

  // =========================================================================
  // ELEMENTOS DEL DOM
  // =========================================================================
  const el = {
    canvas: document.getElementById('oceanCanvas'),
    toastContainer: document.getElementById('toastContainer'),
    cardIdChip: document.getElementById('cardIdChip'),
    cardIdText: document.getElementById('cardIdText'),
    bigCardIdDisplay: document.getElementById('bigCardIdDisplay'),
    soundToggleBtn: document.getElementById('soundToggleBtn'),
    soundIconOn: document.getElementById('soundIconOn'),
    soundIconOff: document.getElementById('soundIconOff'),
    cardTiltLayer: document.getElementById('cardTiltLayer'),
    card3dWrap: document.getElementById('card3dWrap'),
    loyaltyCardFront: document.getElementById('loyaltyCardFront'),
    cardGlare: document.getElementById('cardGlare'),
    logoMedallion: document.getElementById('logoMedallion'),
    vipBadge: document.getElementById('vipBadge'),
    progressLabel: document.getElementById('progressLabel'),
    progressCounter: document.getElementById('progressCounter'),
    tideProgressBar: document.getElementById('tideProgressBar'),
    tideBarFill: document.getElementById('tideBarFill'),
    stampsGrid: document.getElementById('stampsGrid'),
    rewardBanner: document.getElementById('rewardBanner'),
    rewardBannerTitle: document.getElementById('rewardBannerTitle'),
    rewardBannerDesc: document.getElementById('rewardBannerDesc'),
    rewardVoucherBadge: document.getElementById('rewardVoucherBadge'),
    rewardVoucherText: document.getElementById('rewardVoucherText'),
    cooldownStatusText: document.getElementById('cooldownStatusText'),
    minPurchaseRule: document.getElementById('minPurchaseRule'),
    lifetimeVisitsCount: document.getElementById('lifetimeVisitsCount'),
    historyList: document.getElementById('historyList'),
    flipToBackBtn: document.getElementById('flipToBackBtn'),
    flipToFrontBtn: document.getElementById('flipToFrontBtn'),
    stampActionsGroup: document.getElementById('stampActionsGroup'),
    redeemActionsGroup: document.getElementById('redeemActionsGroup'),
    openScannerBtn: document.getElementById('openScannerBtn'),
    openCodeBtn: document.getElementById('openCodeBtn'),
    openPinBtn: document.getElementById('openPinBtn'),
    openRedeemBtn: document.getElementById('openRedeemBtn'),
    openRedeemScannerBtn: document.getElementById('openRedeemScannerBtn'),
    switchToCodeBtn: document.getElementById('switchToCodeBtn'),
    scannerTitle: document.getElementById('scannerTitle'),
    scannerStatus: document.getElementById('scannerStatus'),
    qrVideo: document.getElementById('qrVideo'),
    qrCanvas: document.getElementById('qrCanvas'),
    codeModalTitle: document.getElementById('codeModalTitle'),
    shortCodeForm: document.getElementById('shortCodeForm'),
    shortCodeInput: document.getElementById('shortCodeInput'),
    pinModalTitle: document.getElementById('pinModalTitle'),
    pinModalSubtitle: document.getElementById('pinModalSubtitle'),
    staffPinForm: document.getElementById('staffPinForm'),
    staffPinInput: document.getElementById('staffPinInput'),
    staffNoteInput: document.getElementById('staffNoteInput'),
    staffPinSubmitBtn: document.getElementById('staffPinSubmitBtn')
  };

  // =========================================================================
  // NOTIFICACIONES TOAST SOBRIAS
  // =========================================================================
  function showToast(message, type = 'info', durationMs = 4200) {
    while (el.toastContainer.children.length >= 2) {
      el.toastContainer.firstElementChild.remove();
    }
    const t = document.createElement('div');
    t.className = `toast ${type === 'success' ? 'toast-success' : type === 'error' ? 'toast-error' : type === 'gold' ? 'toast-gold' : ''}`;
    t.textContent = message;
    el.toastContainer.appendChild(t);
    setTimeout(() => {
      t.style.opacity = '0';
      t.style.transform = 'translateY(-8px)';
      t.style.transition = 'opacity 0.25s ease, transform 0.25s ease';
      setTimeout(() => t.remove(), 260);
    }, durationMs);
  }

  // =========================================================================
  // LIENZO MARINO SOBRIO (ONDAS CONCÉNTRICAS FINAS AL TOQUE)
  // =========================================================================
  const OceanFX = (function initOceanCanvas() {
    const canvas = el.canvas;
    const ctx = canvas.getContext('2d');
    let width = 0;
    let height = 0;
    const ripples = [];
    const motes = [];

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    resize();
    window.addEventListener('resize', resize);

    for (let i = 0; i < 16; i++) {
      motes.push({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        r: 0.9 + Math.random() * 1.4,
        vy: -(0.1 + Math.random() * 0.22),
        vx: (Math.random() - 0.5) * 0.14,
        kind: i % 2 === 0 ? 'gold' : 'sea',
        alpha: 0.1 + Math.random() * 0.2
      });
    }

    function spawnTouch(x, y, intensity = 1) {
      ripples.push({
        x, y,
        r: 8,
        maxR: 64 + intensity * 30,
        alpha: 0.34,
        color: intensity > 1.2 ? '220, 186, 109' : '138, 179, 209'
      });
      if (intensity > 1.1) {
        setTimeout(() => {
          ripples.push({
            x, y,
            r: 6,
            maxR: 96 + intensity * 26,
            alpha: 0.26,
            color: '220, 186, 109'
          });
        }, 140);
      }
    }

    function celebrate() {
      const cx = width / 2;
      const cy = height * 0.38;
      spawnTouch(cx, cy, 2.0);
      setTimeout(() => spawnTouch(cx, cy, 2.4), 220);
      setTimeout(() => spawnTouch(cx, cy, 1.7), 440);
    }

    function tick() {
      ctx.clearRect(0, 0, width, height);

      for (const p of motes) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.y < -10) {
          p.y = height + 8;
          p.x = Math.random() * width;
        }
        if (p.x < -8) p.x = width + 8;
        if (p.x > width + 8) p.x = -8;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.kind === 'gold'
          ? `rgba(220, 186, 109, ${p.alpha})`
          : `rgba(138, 179, 209, ${p.alpha * 0.8})`;
        ctx.fill();
      }

      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.r += 2.0;
        rp.alpha *= 0.945;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${rp.color}, ${rp.alpha})`;
        ctx.lineWidth = 1.15;
        ctx.stroke();
        if (rp.r >= rp.maxR || rp.alpha < 0.015) ripples.splice(i, 1);
      }

      requestAnimationFrame(tick);
    }

    requestAnimationFrame(tick);

    window.addEventListener('pointerdown', (e) => {
      spawnTouch(e.clientX, e.clientY, 0.85);
    }, { passive: true });

    return { spawnTouch, celebrate };
  })();

  // =========================================================================
  // INCLINACIÓN 3D SUTIL AL TOQUE + REFLEJO METÁLICO (AISLADA EN cardTiltLayer)
  // =========================================================================
  function init3DCardTouch() {
    const tiltLayer = el.cardTiltLayer;
    const glare = el.cardGlare;
    let isPressed = false;

    function updateTilt(clientX, clientY) {
      if (el.card3dWrap.classList.contains('is-flipped')) return;
      const rect = tiltLayer.getBoundingClientRect();
      const px = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const py = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));

      const rotateY = (px - 0.5) * 7;
      const rotateX = (0.5 - py) * 6;

      tiltLayer.style.transition = 'transform 0.12s ease-out';
      tiltLayer.style.transform = `rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg)`;
      glare.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
      glare.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    }

    function resetTilt() {
      isPressed = false;
      tiltLayer.style.transition = 'transform 0.62s cubic-bezier(0.22, 1, 0.36, 1)';
      tiltLayer.style.transform = 'rotateX(0deg) rotateY(0deg)';
      glare.style.setProperty('--mx', '50%');
      glare.style.setProperty('--my', '30%');
    }

    tiltLayer.addEventListener('pointerdown', (e) => {
      // Si el toque ocurre sobre una pegatina, dejamos que la pegatina haga su propia animación 3D
      if (e.target && e.target.closest && e.target.closest('.stamp-slot.is-stamped')) {
        resetTilt();
        return;
      }
      isPressed = true;
      updateTilt(e.clientX, e.clientY);
    }, { passive: true });

    tiltLayer.addEventListener('pointermove', (e) => {
      if (e.target && e.target.closest && e.target.closest('.stamp-slot.is-stamped')) return;
      if (e.pointerType === 'mouse' || isPressed) {
        updateTilt(e.clientX, e.clientY);
      }
    }, { passive: true });

    tiltLayer.addEventListener('pointerup', resetTilt, { passive: true });
    tiltLayer.addEventListener('pointerleave', resetTilt, { passive: true });
    tiltLayer.addEventListener('pointercancel', resetTilt, { passive: true });
  }

  // =========================================================================
  // RENDERIZADO DE LA TARJETA Y LAS 4 PEGATINAS INTERACTIVAS
  // =========================================================================
  function renderCard(justStampedIndex = 0) {
    cfg = Core.getConfig();
    state = Core.loadClientState();

    const formattedId = Core.formatCardIdDisplay(state.cardId);
    el.cardIdText.textContent = formattedId;
    el.bigCardIdDisplay.textContent = formattedId;

    el.soundIconOn.classList.toggle('hidden', !state.soundEnabled);
    el.soundIconOff.classList.toggle('hidden', state.soundEnabled);

    const vip = Core.getVipTier(state.completedCycles, state.totalLifetimeVisits);
    el.vipBadge.textContent = vip.badge;

    const count = state.stamps.length;
    const total = cfg.totalStamps || 4;
    const pct = Math.min(100, Math.round((count / total) * 100));
    const isRewardReady = count >= total;

    el.progressCounter.textContent = `${count} de ${total}`;
    el.tideBarFill.style.width = `${pct}%`;
    el.tideProgressBar.setAttribute('aria-valuenow', String(count));
    el.loyaltyCardFront.classList.toggle('is-reward-ready', isRewardReady);

    if (isRewardReady) {
      el.progressLabel.textContent = 'Bonificación desbloqueada';
    } else if (count === total - 1) {
      el.progressLabel.textContent = 'A una visita de tu bonificación';
    } else {
      el.progressLabel.textContent = `Faltan ${total - count} visitas para tu cortesía`;
    }

    // Renderizar los 4 espacios estilo pegatina troquelada 3D
    el.stampsGrid.innerHTML = '';
    cfg.stampsMeta.forEach((slotMeta, idx) => {
      const stampData = state.stamps.find((s) => s.index === slotMeta.id);
      const isStamped = Boolean(stampData);
      const roman = slotMeta.roman || String(slotMeta.id);
      const angle = STICKER_ANGLES[idx % STICKER_ANGLES.length];

      const slotBtn = document.createElement('button');
      slotBtn.type = 'button';
      slotBtn.setAttribute('data-slot', String(slotMeta.id));
      slotBtn.style.setProperty('--sticker-angle', angle);
      slotBtn.className = [
        'stamp-slot',
        slotMeta.isReward ? 'is-reward-slot' : '',
        isStamped ? 'is-stamped' : '',
        justStampedIndex === slotMeta.id ? 'just-stamped' : ''
      ].filter(Boolean).join(' ');

      const pillText = slotMeta.isReward ? `${roman} · Premio` : `Visita ${roman}`;
      const iconSvg = STAMP_ICONS[slotMeta.icon] || STAMP_ICONS.anchor;

      if (isStamped) {
        // PEGATINA ADHERIDA 3D (con recorte real en esquina y solapa doblada interactiva)
        slotBtn.innerHTML = `
          <div class="sticker-unit">
            <div class="sticker-patch">
              <div class="sticker-foil" aria-hidden="true"></div>
              <span class="slot-pill">${pillText}</span>
              <span class="stamp-verified-mark" aria-hidden="true">${CHECK_SVG}</span>
              <div class="stamp-seal">${iconSvg}</div>
              <div class="slot-title">${slotMeta.title}</div>
              <div class="slot-sub">${Core.formatDateEs(stampData.dateIso)}</div>
            </div>
            <span class="sticker-flap" aria-hidden="true"></span>
          </div>
        `;

        let stickerPressed = false;
        const updateStickerTilt = (clientX, clientY) => {
          const rect = slotBtn.getBoundingClientRect();
          const px = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
          const py = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
          const stx = ((0.5 - py) * 14).toFixed(2);
          const sty = ((px - 0.5) * 16).toFixed(2);
          const foilX = ((px - 0.5) * 110).toFixed(1);
          slotBtn.style.setProperty('--stx', `${stx}deg`);
          slotBtn.style.setProperty('--sty', `${sty}deg`);
          slotBtn.style.setProperty('--foil-x', `${foilX}%`);
        };

        slotBtn.addEventListener('pointerdown', (e) => {
          stickerPressed = true;
          slotBtn.classList.add('is-peeling');
          updateStickerTilt(e.clientX, e.clientY);
        }, { passive: true });

        slotBtn.addEventListener('pointermove', (e) => {
          if (stickerPressed || e.pointerType === 'mouse') {
            updateStickerTilt(e.clientX, e.clientY);
          }
        }, { passive: true });

        const releasePeel = () => {
          stickerPressed = false;
          slotBtn.classList.remove('is-peeling');
          slotBtn.style.setProperty('--stx', '0deg');
          slotBtn.style.setProperty('--sty', '0deg');
          slotBtn.style.setProperty('--foil-x', '-75%');
        };
        slotBtn.addEventListener('pointerup', releasePeel, { passive: true });
        slotBtn.addEventListener('pointerleave', releasePeel, { passive: true });
        slotBtn.addEventListener('pointercancel', releasePeel, { passive: true });
      } else {
        // ESPACIO VACÍO EN EL ÁLBUM ESPERANDO PEGATINA
        slotBtn.innerHTML = `
          <div class="sticker-bed">
            <span class="slot-pill">${pillText}</span>
            <span class="slot-status-tag">${slotMeta.isReward ? 'Cortesía' : 'Disponible'}</span>
            <div class="stamp-seal">${iconSvg}</div>
            <div class="slot-title">${slotMeta.title}</div>
            <div class="slot-sub">${slotMeta.subtitle}</div>
          </div>
        `;
      }

      slotBtn.addEventListener('click', (ev) => {
        if (!isStamped) {
          const bed = slotBtn.querySelector('.sticker-bed');
          if (bed) {
            const rect = bed.getBoundingClientRect();
            const ripple = document.createElement('span');
            const size = Math.max(rect.width, rect.height);
            ripple.className = 'stamp-ripple';
            ripple.style.width = `${size}px`;
            ripple.style.height = `${size}px`;
            ripple.style.left = `${(ev.clientX || rect.left + rect.width / 2) - rect.left - size / 2}px`;
            ripple.style.top = `${(ev.clientY || rect.top + rect.height / 2) - rect.top - size / 2}px`;
            bed.appendChild(ripple);
            setTimeout(() => ripple.remove(), 620);
          }
        }

        Core.SoundFX.tap(state.soundEnabled);
        Core.vibrate(14);

        if (isStamped) {
          const noteInfo = stampData.note ? ` · ${stampData.note}` : '';
          showToast(`Pegatina ${roman} verificada el ${Core.formatDateEs(stampData.dateIso)}${noteInfo}.`, 'success', 3200);
        } else if (isRewardReady) {
          showToast('Tu bonificación está disponible. Presenta esta pantalla en caja para canjearla.', 'gold', 3400);
        } else if (slotMeta.isReward) {
          showToast(`Cuarta visita: al adherir esta pegatina desbloqueas ${cfg.rewardDescription}`, 'gold', 3800);
        } else {
          showToast(`Espacio ${roman}: al cancelar tu cuenta solicita el código QR dinámico en caja para adherir esta pegatina.`, 'info', 3400);
        }
      });

      el.stampsGrid.appendChild(slotBtn);
    });

    // Banner de Bonificación
    el.rewardBanner.classList.toggle('unlocked', isRewardReady);
    el.rewardBannerTitle.textContent = isRewardReady
      ? 'Bonificación desbloqueada'
      : `Bonificación · ${cfg.rewardTitle}`;
    el.rewardBannerDesc.textContent = cfg.rewardDescription;

    if (isRewardReady && state.rewardCode) {
      el.rewardVoucherBadge.classList.remove('hidden');
      el.rewardVoucherText.textContent = state.rewardCode;
    } else {
      el.rewardVoucherBadge.classList.add('hidden');
    }

    el.stampActionsGroup.classList.toggle('hidden', isRewardReady);
    el.redeemActionsGroup.classList.toggle('hidden', !isRewardReady);

    const remMs = Core.getCooldownRemainingMs(state);
    if (!isRewardReady && remMs > 0) {
      el.cooldownStatusText.textContent = `Siguiente sello disponible en ${Core.formatDurationShort(remMs)}`;
    } else {
      el.cooldownStatusText.textContent = cfg.location;
    }

    el.minPurchaseRule.textContent = cfg.minPurchaseText;
    el.lifetimeVisitsCount.textContent = String(state.totalLifetimeVisits);
    renderHistory();
  }

  function renderHistory() {
    if (!state.history || state.history.length === 0) {
      el.historyList.innerHTML = '<div class="history-item"><span>Sin visitas registradas aún</span><span>—</span></div>';
      return;
    }
    el.historyList.innerHTML = state.history.map((item) => {
      let label = 'Pegatina aplicada';
      if (item.type === 'STAMP') {
        label = `Visita #${item.stampNumber}${item.note ? ' · ' + item.note : ''}`;
      } else if (item.type === 'REWARD_UNLOCKED') {
        label = 'Cuarta visita · Bonificación habilitada';
      } else if (item.type === 'REDEEMED') {
        label = `Cortesía canjeada (${item.code || 'Validada'})`;
      }
      return `
        <div class="history-item">
          <span>${label}</span>
          <span style="opacity:0.65; font-size:10px; white-space:nowrap;">${Core.formatDateEs(item.dateIso)}</span>
        </div>
      `;
    }).join('');
  }

  // =========================================================================
  // GESTIÓN DE MODALES
  // =========================================================================
  function openModal(id) {
    const m = document.getElementById(id);
    if (m) m.classList.add('is-open');
  }

  function closeModal(id) {
    const m = document.getElementById(id);
    if (m) m.classList.remove('is-open');
    if (id === 'scannerModal') stopScanner();
  }

  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.getAttribute('data-close-modal')));
  });

  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal(backdrop.id);
    });
  });

  // =========================================================================
  // PROCESAMIENTO DE TOKENS VERIFICADOS (PEGATINA O CANJE)
  // =========================================================================
  function handleVerifiedAction(result, methodLabel) {
    if (result.action === 'R') {
      const res = Core.applyVerifiedRedemption(state, {
        nonce: result.nonce,
        note: result.note || methodLabel
      });
      if (!res.ok) {
        Core.SoundFX.error(state.soundEnabled);
        showToast(res.message, 'error');
        return;
      }
      Core.SoundFX.reward(state.soundEnabled);
      Core.vibrate([30, 35, 65]);
      OceanFX.celebrate();
      showToast(`Bonificación ${res.redeemedCode} canjeada correctamente. Tu tarjeta ha iniciado un nuevo ciclo.`, 'gold', 5200);
      renderCard(0);
      return;
    }

    const res = Core.applyVerifiedStamp(state, {
      nonce: result.nonce,
      method: methodLabel,
      note: result.note || '',
      bypassCooldown: Boolean(result.bypassCooldown)
    });

    if (!res.ok) {
      Core.SoundFX.error(state.soundEnabled);
      Core.vibrate([70, 35, 70]);
      showToast(res.message, 'error', 5000);
      return;
    }

    if (res.unlockedReward) {
      Core.SoundFX.reward(state.soundEnabled);
      Core.vibrate([40, 40, 100]);
      OceanFX.celebrate();
      showToast(`Cuarta visita completada. Tu cupón de bonificación ${res.rewardCode} está listo para canjear en caja.`, 'gold', 6000);
    } else {
      Core.SoundFX.stamp(state.soundEnabled);
      Core.vibrate([25, 25, 40]);
      OceanFX.spawnTouch(window.innerWidth / 2, window.innerHeight * 0.42, 1.5);
      showToast(`Pegatina ${res.stampIndex} de 4 adherida correctamente. Gracias por visitar JG Fuego & Mar.`, 'success', 4200);
    }

    renderCard(res.stampIndex);
  }

  // =========================================================================
  // ESCÁNER DE CÁMARA QR EN VIVO (jsQR)
  // =========================================================================
  async function startScanner(mode) {
    currentModalMode = mode;
    el.scannerTitle.textContent = mode === 'R'
      ? 'Escanear QR de Canje'
      : 'Escanear QR de Caja';
    el.scannerStatus.textContent = 'Activando cámara...';
    openModal('scannerModal');

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      el.scannerStatus.textContent = 'La cámara requiere conexión segura (HTTPS o localhost). Utiliza "Código de 6 dígitos" o "Sellar con mesero".';
      return;
    }

    try {
      scannerStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false
      });
      el.qrVideo.srcObject = scannerStream;
      await el.qrVideo.play();
      isScanning = true;
      el.scannerStatus.textContent = 'Enfoca el código QR dinámico vigente en la pantalla de caja.';
      scanFrame();
    } catch (_) {
      el.scannerStatus.textContent = 'No fue posible abrir la cámara. Concede el permiso o utiliza el código de 6 dígitos.';
    }
  }

  function stopScanner() {
    isScanning = false;
    if (scannerRaf) cancelAnimationFrame(scannerRaf);
    scannerRaf = null;
    if (scannerStream) {
      scannerStream.getTracks().forEach((t) => t.stop());
      scannerStream = null;
    }
    el.qrVideo.srcObject = null;
  }

  function scanFrame() {
    if (!isScanning) return;
    const video = el.qrVideo;
    if (video.readyState === video.HAVE_ENOUGH_DATA) {
      const canvas = el.qrCanvas;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      if (typeof window.jsQR === 'function') {
        const code = window.jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'dontInvert'
        });
        if (code && code.data) {
          stopScanner();
          closeModal('scannerModal');
          const verification = Core.verifyTokenPayload(code.data, state);
          if (!verification.ok) {
            Core.SoundFX.error(state.soundEnabled);
            Core.vibrate([70, 35, 70]);
            showToast(verification.message, 'error', 5000);
            return;
          }
          if (currentModalMode === 'R' && verification.action !== 'R') {
            showToast('Este código corresponde a un sello de visita, no a un canje de premio.', 'error', 4600);
            return;
          }
          if (currentModalMode === 'S' && verification.action === 'R') {
            showToast('Este código corresponde a un canje de bonificación.', 'error');
            return;
          }
          handleVerifiedAction(verification, 'QR Dinámico');
          return;
        }
      }
    }
    scannerRaf = requestAnimationFrame(scanFrame);
  }

  // =========================================================================
  // EVENTOS DE INTERFAZ
  // =========================================================================
  el.soundToggleBtn.addEventListener('click', () => {
    state.soundEnabled = !state.soundEnabled;
    Core.saveClientState(state);
    renderCard();
    if (state.soundEnabled) Core.SoundFX.tap(true);
    showToast(state.soundEnabled ? 'Sonido táctil activado.' : 'Sonido táctil silenciado.', 'info', 2000);
  });

  el.cardIdChip.addEventListener('click', () => {
    Core.SoundFX.tap(state.soundEnabled);
    openModal('cardIdModal');
  });

  el.logoMedallion.addEventListener('click', (e) => {
    Core.SoundFX.tap(state.soundEnabled);
    Core.vibrate(16);
    OceanFX.spawnTouch(e.clientX, e.clientY, 1.35);
  });

  el.flipToBackBtn.addEventListener('click', () => {
    Core.SoundFX.tap(state.soundEnabled);
    el.cardTiltLayer.style.transition = 'transform 0.3s ease-out';
    el.cardTiltLayer.style.transform = 'rotateX(0deg) rotateY(0deg)';
    el.card3dWrap.classList.add('is-flipped');
  });

  el.flipToFrontBtn.addEventListener('click', () => {
    Core.SoundFX.tap(state.soundEnabled);
    el.card3dWrap.classList.remove('is-flipped');
  });

  el.openScannerBtn.addEventListener('click', () => {
    Core.SoundFX.tap(state.soundEnabled);
    startScanner('S');
  });

  el.openCodeBtn.addEventListener('click', () => {
    Core.SoundFX.tap(state.soundEnabled);
    currentModalMode = 'S';
    el.codeModalTitle.textContent = 'Código de Caja';
    el.shortCodeInput.value = '';
    openModal('codeModal');
    setTimeout(() => el.shortCodeInput.focus(), 180);
  });

  el.switchToCodeBtn.addEventListener('click', () => {
    closeModal('scannerModal');
    el.codeModalTitle.textContent = currentModalMode === 'R'
      ? 'Código de Canje'
      : 'Código de Caja';
    el.shortCodeInput.value = '';
    openModal('codeModal');
    setTimeout(() => el.shortCodeInput.focus(), 180);
  });

  el.openPinBtn.addEventListener('click', () => {
    Core.SoundFX.tap(state.soundEnabled);
    currentModalMode = 'S';
    el.pinModalTitle.textContent = 'Autorización de Personal';
    el.pinModalSubtitle.innerHTML = 'Presenta el teléfono al mesero o cajero para digitar el <strong>PIN de autorización</strong> y registrar la visita.';
    el.staffPinSubmitBtn.textContent = 'Autorizar pegatina';
    el.staffPinInput.value = '';
    el.staffNoteInput.value = '';
    openModal('pinModal');
    setTimeout(() => el.staffPinInput.focus(), 180);
  });

  el.openRedeemBtn.addEventListener('click', () => {
    Core.SoundFX.tap(state.soundEnabled);
    currentModalMode = 'R';
    el.pinModalTitle.textContent = 'Validar Canje en Caja';
    el.pinModalSubtitle.innerHTML = `Presenta el cupón <strong>${state.rewardCode || ''}</strong> al personal de caja para confirmar la entrega de la bonificación.`;
    el.staffPinSubmitBtn.textContent = 'Confirmar entrega de bonificación';
    el.staffPinInput.value = '';
    el.staffNoteInput.value = '';
    openModal('pinModal');
    setTimeout(() => el.staffPinInput.focus(), 180);
  });

  if (el.openRedeemScannerBtn) {
    el.openRedeemScannerBtn.addEventListener('click', () => {
      Core.SoundFX.tap(state.soundEnabled);
      startScanner('R');
    });
  }

  el.shortCodeInput.addEventListener('input', () => {
    const digits = el.shortCodeInput.value.replace(/\D/g, '').slice(0, 6);
    el.shortCodeInput.value = digits.length > 3 ? `${digits.slice(0, 3)}-${digits.slice(3)}` : digits;
  });

  el.shortCodeForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const res = Core.verifyShortCode(el.shortCodeInput.value, currentModalMode, state);
    if (!res.ok) {
      Core.SoundFX.error(state.soundEnabled);
      Core.vibrate([70, 35, 70]);
      showToast(res.message, 'error', 4800);
      return;
    }
    closeModal('codeModal');
    handleVerifiedAction(res, 'Código 6 dígitos');
  });

  el.staffPinForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!Core.verifyStaffPin(el.staffPinInput.value)) {
      Core.SoundFX.error(state.soundEnabled);
      Core.vibrate([85, 35, 85]);
      showToast('PIN incorrecto. Solo el personal autorizado puede registrar visitas.', 'error', 4200);
      el.staffPinInput.value = '';
      el.staffPinInput.focus();
      return;
    }
    const note = el.staffNoteInput.value.trim();
    closeModal('pinModal');
    handleVerifiedAction({
      action: currentModalMode,
      nonce: `PIN-${Date.now()}`,
      note: note || 'Validado en caja',
      bypassCooldown: true
    }, 'PIN Personal');
  });

  setInterval(() => renderCard(), 60000);

  init3DCardTouch();
  renderCard();
})();
