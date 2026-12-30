// Art-directed UI Manager for Pen Fight 3D — "Desk & Chalk" visual identity.
import { PENS, PEN_CATEGORIES, getPenById, getEffectivePenStats, getUpgradeCost } from '../data/pens.js';
import { LEVELS, getLevelById } from '../data/levels.js';
import { SCENARIOS, getScenarioById } from '../data/scenarios.js';
import { ACHIEVEMENTS } from '../data/achievements.js';
import { PenPreview3D } from './PenPreview3D.js';
import { renderLevelSceneSVG } from './LevelArt.js';

export class UIManager {
  constructor(root, engine, saveManager, audioManager) {
    this.root = root;
    this.engine = engine;
    this.save = saveManager;
    this.audio = audioManager;

    this.screen = 'menu'; // 'menu' | 'hud' | 'levels' | 'collection' | 'shop' | 'scenarios' | 'profile' | 'settings' | 'pause' | 'match_over'
    this.selectedCategory = 'All';
    this.selectedPenId = this.save.data.equippedPen;
    this.selectedLevelId = this.getDefaultSelectedLevelId();
    this.previewSkinId = this.save.data.equippedSkins[this.selectedPenId] || 'default';
    this.preview3D = null;
    this.matchOverData = null;
    this.bannerTimer = null;

    this.createLoadingScreen();
    this.save.onChange(() => {
      if (['menu', 'collection', 'shop', 'scenarios', 'profile', 'levels'].includes(this.screen)) {
        this.updateCoinPills();
      }
    });
  }

  getDefaultSelectedLevelId() {
    const next = LEVELS.find((l) => !this.save.data.completedLevels.includes(l.id));
    return next ? next.id : LEVELS[LEVELS.length - 1].id;
  }

  createLoadingScreen() {
    this.loadingEl = document.createElement('div');
    this.loadingEl.className = 'loading-screen';
    this.loadingEl.innerHTML = `
      <div class="loading-eyebrow">Back Bench Championship</div>
      <div class="loading-title">Pen Fight 3D</div>
      <div class="loading-bar-wrap"><div class="loading-bar-fill" id="load-fill"></div></div>
      <div class="loading-sub" id="load-sub">Setting up the desk &amp; physics...</div>
    `;
    document.body.appendChild(this.loadingEl);
  }

  setLoading(pct, msg) {
    const fill = document.getElementById('load-fill');
    const sub = document.getElementById('load-sub');
    if (fill) fill.style.width = `${pct}%`;
    if (sub) sub.textContent = msg;
  }

  hideLoading() {
    this.loadingEl.classList.add('hidden');
  }

  showToast(msg) {
    const old = document.querySelector('.toast');
    if (old) old.remove();
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  showRoundBanner(big, sub, color = '#e5c37a') {
    let el = document.getElementById('round-banner');
    if (!el) {
      el = document.createElement('div');
      el.id = 'round-banner';
      el.className = 'round-banner';
      this.root.appendChild(el);
    }
    el.innerHTML = `<div class="big" style="color:${color}">${big}</div><div class="sub">${sub}</div>`;
    el.classList.add('show');
    if (this.bannerTimer) clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => el.classList.remove('show'), 1450);
  }

  showFloatingText(pos, text, color = '#e5c37a') {
    if (!pos) return;
    const el = document.createElement('div');
    el.className = 'floating-pop';
    el.textContent = text;
    el.style.left = `${pos.x}px`;
    el.style.top = `${pos.y}px`;
    el.style.color = color;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 950);
  }

  updatePowerBar(pct) {
    const fill = document.getElementById('hud-power-fill');
    if (fill) fill.style.width = `${pct}%`;
  }

  updateCoinPills() {
    document.querySelectorAll('[data-coin-val]').forEach((el) => {
      el.textContent = this.save.data.coins.toLocaleString();
    });
  }

  destroyPreview() {
    if (this.preview3D) {
      this.preview3D.dispose();
      this.preview3D = null;
    }
  }

  setScreen(screenName) {
    this.destroyPreview();
    this.screen = screenName;
    if (screenName === 'collection' || screenName === 'shop') {
      this.selectedPenId = this.save.data.equippedPen;
      this.previewSkinId = this.save.data.equippedSkins[this.selectedPenId] || 'default';
    } else if (screenName === 'levels') {
      this.selectedLevelId = this.getDefaultSelectedLevelId();
    }
    this.render();
  }

  render() {
    const s = this.save.data;
    const equippedPen = getPenById(s.equippedPen);
    const currentScen = getScenarioById(s.selectedScenario);
    const claimableAch = this.save.getClaimableAchievements().length;
    const dailyReady = this.save.canClaimDailyReward();

    if (this.screen === 'menu') {
      this.root.innerHTML = `
        <div class="top-bar interactive">
          <div class="pill-group">
            <div class="coin-ledger"><span class="coin-emblem">$</span><span data-coin-val>${s.coins.toLocaleString()}</span></div>
            <button class="icon-btn" id="btn-daily">
              Daily Reward ${dailyReady ? '<span class="badge-dot"></span>' : '· Claimed'}
            </button>
          </div>
          <div class="pill-group">
            <button class="icon-btn" id="btn-profile">${this.escapeHtml(s.playerName)} ${claimableAch ? '<span class="badge-dot"></span>' : ''}</button>
            <button class="icon-btn" id="btn-settings">Settings</button>
          </div>
        </div>

        <div class="menu-overlay">
          <div class="menu-hero interactive">
            <div class="menu-hand-note">School Bench League</div>
            <h1 class="hero-title">Pen <span>Fight</span> 3D</h1>
            <p class="hero-desc">Line up on the wooden desk, pick your flick point, and knock your classmate's pen off the edge while the room watches.</p>
            <div class="menu-cta-stack">
              <button class="btn-brass" id="btn-play-now">Play Match</button>
              <button class="btn-chalk" id="btn-levels">Campaign</button>
            </div>
          </div>

          <div class="menu-nav-bar interactive">
            <button class="nav-tile" id="btn-collection">Collection · ${s.ownedPens.length}/${PENS.length}</button>
            <button class="nav-tile" id="btn-shop">Pen Shop</button>
            <button class="nav-tile" id="btn-scenarios">Classrooms · ${s.unlockedScenarios.length}/${SCENARIOS.length}</button>
          </div>
        </div>

        <div class="menu-equipped-tag">
          <div class="label">${currentScen.name}</div>
          <div class="val">${equippedPen.name}</div>
        </div>
      `;
      this.bindMenuEvents();
      return;
    }

    if (this.screen === 'hud') {
      const snap = this.engine.getHudSnapshot();
      const playerPips = Array.from({ length: snap.roundsToWin }, (_, i) =>
        `<span class="pip ${i < snap.playerScore ? 'player-on' : ''}"></span>`
      ).join('');
      const enemyPips = Array.from({ length: snap.roundsToWin }, (_, i) =>
        `<span class="pip ${i < snap.enemyScore ? 'enemy-on' : ''}"></span>`
      ).join('');

      const turnText = snap.mode === 'player_aim'
        ? 'Your Turn — Drag Back to Flick'
        : snap.mode === 'ai_thinking'
        ? `${snap.opponentName} is aiming...`
        : snap.mode === 'shot_in_flight'
        ? 'In Motion'
        : `Round ${snap.roundNumber}`;

      this.root.innerHTML = `
        <div class="hud-top">
          <div class="scoreboard">
            <div class="score-side">
              <span class="score-name">${this.escapeHtml(s.playerName)}</span>
              <div class="score-pips">${playerPips}</div>
            </div>
            <span class="vs-pill">Match ${snap.levelId}</span>
            <div class="score-side">
              <div class="score-pips">${enemyPips}</div>
              <span class="score-name">${this.escapeHtml(snap.opponentName)}</span>
            </div>
          </div>
          <div class="pill-group interactive">
            <button class="icon-btn" id="btn-cam">View: ${snap.cameraPreset}</button>
            <button class="icon-btn" id="btn-pause">Pause</button>
          </div>
        </div>

        <div class="hud-bottom">
          <div class="turn-badge ${snap.turn}">${turnText}</div>
          <div class="power-bar-wrap"><div class="power-bar-fill" id="hud-power-fill" style="width:${snap.powerPercent}%"></div></div>
          ${snap.mode === 'player_aim' ? '<div class="hint-text">Grab anywhere along your pen to spin or drive straight</div>' : ''}
        </div>
      `;

      document.getElementById('btn-cam')?.addEventListener('click', () => {
        this.audio.playUiClick();
        this.engine.cycleCameraPreset();
        this.render();
      });
      document.getElementById('btn-pause')?.addEventListener('click', () => {
        this.audio.playUiClick();
        this.engine.togglePause();
        this.setScreen('pause');
      });
      return;
    }

    if (this.screen === 'pause') {
      this.root.innerHTML = `
        <div class="panel-backdrop interactive">
          <div class="panel-window narrow">
            <div class="panel-header">
              <h2>Match Paused</h2>
              <button class="icon-btn" id="btn-resume-x">Close</button>
            </div>
            <div class="panel-body" style="display:flex;flex-direction:column;gap:10px;">
              <button class="btn-brass" id="btn-resume">Resume Match</button>
              <button class="btn-chalk" id="btn-restart">Restart Level</button>
              <button class="btn-chalk" id="btn-settings-p">Settings</button>
              <button class="btn-chalk" id="btn-quit">Exit to Menu</button>
            </div>
          </div>
        </div>
      `;
      const resume = () => {
        this.audio.playUiClick();
        this.engine.togglePause();
        this.setScreen('hud');
      };
      document.getElementById('btn-resume')?.addEventListener('click', resume);
      document.getElementById('btn-resume-x')?.addEventListener('click', resume);
      document.getElementById('btn-restart')?.addEventListener('click', () => {
        this.audio.playUiClick();
        const lvl = this.engine.currentLevel?.id || 1;
        this.engine.startMatch(lvl);
        this.setScreen('hud');
      });
      document.getElementById('btn-settings-p')?.addEventListener('click', () => {
        this.audio.playUiClick();
        this.setScreen('settings');
      });
      document.getElementById('btn-quit')?.addEventListener('click', () => {
        this.audio.playUiClick();
        this.engine.returnToMenu();
        this.setScreen('menu');
      });
      return;
    }

    if (this.screen === 'match_over' && this.matchOverData) {
      const d = this.matchOverData;
      const nextLvl = LEVELS.find((l) => l.id === d.level.id + 1);
      const scenUnlocked = d.unlockedScenario ? getScenarioById(d.unlockedScenario) : null;
      this.root.innerHTML = `
        <div class="panel-backdrop interactive">
          <div class="panel-window narrow" style="text-align:center;">
            <div class="panel-header" style="justify-content:center;">
              <h2 style="font-size:2rem;color:${d.won ? '#e5c37a' : '#e08976'}">
                ${d.won ? 'Victory' : 'Defeat'}
              </h2>
            </div>
            <div class="panel-body" style="display:flex;flex-direction:column;gap:14px;">
              <div style="font-family:var(--font-display);font-size:1.35rem;font-weight:700;">
                ${d.playerScore} – ${d.enemyScore} vs ${this.escapeHtml(d.level.opponentName)}
              </div>
              <div class="coin-ledger" style="align-self:center;">
                <span class="coin-emblem">$</span> +${d.rewardCoins.toLocaleString()} coins ${d.firstWin ? '· First win bonus' : ''}
              </div>
              ${scenUnlocked ? `<div style="color:#7bb4e8;font-weight:600;font-size:0.9rem;">Unlocked classroom: ${scenUnlocked.name}</div>` : ''}
              ${d.newlyClaimable?.length ? `<div style="color:#7cc493;font-weight:600;font-size:0.9rem;">${d.newlyClaimable.length} achievement reward ready in Profile</div>` : ''}
              <div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin-top:8px;">
                ${d.won && nextLvl ? `<button class="btn-brass" id="btn-next-lvl">Next Level</button>` : ''}
                <button class="btn-chalk" id="btn-rematch">Rematch</button>
                <button class="btn-chalk" id="btn-menu-end">Main Menu</button>
              </div>
            </div>
          </div>
        </div>
      `;
      document.getElementById('btn-next-lvl')?.addEventListener('click', () => {
        this.audio.playUiClick();
        this.engine.startMatch(nextLvl.id, nextLvl.scenarioId);
        this.setScreen('hud');
      });
      document.getElementById('btn-rematch')?.addEventListener('click', () => {
        this.audio.playUiClick();
        this.engine.startMatch(d.level.id);
        this.setScreen('hud');
      });
      document.getElementById('btn-menu-end')?.addEventListener('click', () => {
        this.audio.playUiClick();
        this.engine.returnToMenu();
        this.setScreen('menu');
      });
      return;
    }

    // =========================================================================
    // REDESIGNED: CAMPAIGN LEVELS (Sunlit School Noticeboard + Wooden Clipboard)
    // =========================================================================
    if (this.screen === 'levels') {
      const currentNextId = this.getDefaultSelectedLevelId();
      const clearedCount = s.completedLevels.length;
      const pct = Math.round((clearedCount / LEVELS.length) * 100);
      const focused = getLevelById(this.selectedLevelId);
      const focusedDone = s.completedLevels.includes(focused.id);
      const focusedUnlocked = focused.id === 1 || s.completedLevels.includes(focused.id - 1);
      const focusedOppPen = getPenById(focused.opponentPenId);
      const focusedScen = getScenarioById(focused.scenarioId);
      const unlockScenObj = focused.unlocksScenario ? getScenarioById(focused.unlocksScenario) : null;

      const polaroidCardsHtml = LEVELS.map((lvl) => {
        const done = s.completedLevels.includes(lvl.id);
        const unlocked = lvl.id === 1 || s.completedLevels.includes(lvl.id - 1);
        const isCurrent = unlocked && !done && lvl.id === currentNextId;
        const isSelected = lvl.id === focused.id;
        const pinHtml = unlocked
          ? `<span class="polaroid-tack ${isCurrent ? 'tack-red' : ''}"></span>`
          : `<span class="polaroid-tape"></span>`;
        return `
          <button
            class="polaroid-card ${isSelected ? 'active' : ''} ${done ? 'is-done' : ''} ${isCurrent ? 'is-current' : ''} ${!unlocked ? 'is-locked' : ''}"
            data-select-level="${lvl.id}"
          >
            ${pinHtml}
            <div class="polaroid-photo">
              ${renderLevelSceneSVG(lvl.id, lvl.scenarioId, { locked: !unlocked })}
              ${done ? '<span class="polaroid-stamp-cleared">CLEARED</span>' : ''}
              ${isCurrent ? '<span class="polaroid-stamp-next">NEXT</span>' : ''}
            </div>
            <div class="polaroid-caption">
              <span class="polaroid-period">Period ${lvl.id}</span>
              <span class="polaroid-title">${lvl.name}</span>
              <div class="polaroid-foot">
                <span>vs ${lvl.opponentName}</span>
                <span class="polaroid-reward">$${lvl.rewardCoins}</span>
              </div>
            </div>
          </button>
        `;
      }).join('');

      // Continuous red-yarn thread connecting Periods 1->4 (top row) and 5->8 (bottom row)
      const yarnSvg = `
        <svg class="yarn-overlay" viewBox="0 0 800 440" preserveAspectRatio="none" aria-hidden="true">
          <path d="M95 14 L298 14 L502 14 L705 14 Q760 110 705 228 L502 228 L298 228 L95 228"
                fill="none" stroke="#b53824" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"
                stroke-dasharray="1 0" opacity="0.82"/>
        </svg>
      `;

      this.root.innerHTML = `
        <div class="campaign-world interactive">
          <header class="school-beam-header">
            <div class="studio-title-group">
              <h2 class="studio-title">Campaign</h2>
              <span class="studio-sub">Eight benches to the title</span>
            </div>
            <div class="studio-topbar-right">
              <div class="coin-ledger"><span class="coin-emblem">$</span><span data-coin-val>${s.coins.toLocaleString()}</span></div>
              <button class="icon-btn" id="btn-panel-back">Back</button>
            </div>
          </header>

          <div class="campaign-hall-layout">
            <section class="noticeboard-frame">
              <div class="noticeboard-felt">
                <div class="noticeboard-top-strip">
                  <div class="meta">Cleared <strong>${clearedCount}</strong> of <strong>${LEVELS.length}</strong> school matches</div>
                  <div class="campaign-track">
                    <div class="campaign-track-fill" style="width:${pct}%"></div>
                  </div>
                </div>
                <div class="polaroid-grid-wrap">
                  ${yarnSvg}
                  <div class="polaroid-grid">${polaroidCardsHtml}</div>
                </div>
              </div>
            </section>

            <aside class="clipboard-wrap">
              <div class="clipboard-clip"></div>
              <article class="clipboard-paper">
                <div class="clipboard-hero">
                  ${renderLevelSceneSVG(focused.id, focused.scenarioId, { locked: !focusedUnlocked })}
                  <div class="dossier-period-tag">Period ${focused.id} · ${focused.subtitle}</div>
                </div>
                <div class="dossier-body">
                  <h3 class="dossier-heading">${focused.name}</h3>
                  <p class="dossier-desc">${focused.description}</p>

                  <div class="dossier-specs">
                    <div class="dossier-spec-row">
                      <span class="dossier-spec-label">Opponent</span>
                      <span class="dossier-spec-val">${focused.opponentName} · ${focused.opponentTitle}</span>
                    </div>
                    <div class="dossier-spec-row">
                      <span class="dossier-spec-label">Opponent's Pen</span>
                      <span class="dossier-spec-val">${focusedOppPen.name}</span>
                    </div>
                    <div class="dossier-spec-row">
                      <span class="dossier-spec-label">Location</span>
                      <span class="dossier-spec-val">${focusedScen.name}</span>
                    </div>
                    <div class="dossier-spec-row">
                      <span class="dossier-spec-label">Format</span>
                      <span class="dossier-spec-val">First to ${focused.roundsToWin}</span>
                    </div>
                    <div class="dossier-spec-row">
                      <span class="dossier-spec-label">Reward</span>
                      <span class="dossier-spec-val">$${focused.rewardCoins.toLocaleString()}${!focusedDone ? ` + $${focused.firstWinBonus} bonus` : ''}</span>
                    </div>
                  </div>

                  ${unlockScenObj ? `<div class="dossier-unlock-note">Unlocks: ${unlockScenObj.name}</div>` : ''}

                  <div class="dossier-action">
                    ${focusedUnlocked
                      ? `<button class="btn-brass" id="btn-launch-level" style="width:100%;">${focusedDone ? 'Replay Match' : 'Play Match'}</button>`
                      : `<div class="dossier-lock-note">Clear Period ${focused.id - 1} to unlock this bench.</div>
                         <button class="btn-ink" disabled style="width:100%;opacity:0.45;cursor:not-allowed;">Locked</button>`
                    }
                  </div>
                </div>
              </article>
            </aside>
          </div>
        </div>
      `;

      this.bindBackBtn();
      this.root.querySelectorAll('[data-select-level]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.audio.playUiClick();
          this.selectedLevelId = Number(btn.getAttribute('data-select-level'));
          this.render();
        });
      });

      document.getElementById('btn-launch-level')?.addEventListener('click', () => {
        this.audio.playUiClick();
        this.engine.startMatch(focused.id, focused.scenarioId);
        this.setScreen('hud');
      });
      return;
    }

    // =========================================================================
    // REDESIGNED: PEN SHOP & COLLECTION (Hero 3D Showcase + Ledger Drawer)
    // =========================================================================
    if (this.screen === 'collection' || this.screen === 'shop') {
      const isShop = this.screen === 'shop';
      const filtered = this.selectedCategory === 'All'
        ? PENS
        : PENS.filter((p) => p.category === this.selectedCategory);
      const selected = getPenById(this.selectedPenId);
      const owned = this.save.hasPen(selected.id);
      const isEquipped = s.equippedPen === selected.id;
      const effStats = getEffectivePenStats(selected, s.penUpgrades);
      const reqOk = !selected.requiredLevel || s.completedLevels.includes(selected.requiredLevel);

      const tabsHtml = PEN_CATEGORIES.map((cat) =>
        `<button class="catalog-tab ${cat === this.selectedCategory ? 'active' : ''}" data-cat="${cat}">${cat}</button>`
      ).join('');

      const rowsHtml = filtered.map((pen) => {
        const isOwn = this.save.hasPen(pen.id);
        const eq = s.equippedPen === pen.id;
        const statusClass = eq ? 'status-equipped' : isOwn ? 'status-owned' : 'status-price';
        const statusLabel = eq ? 'Equipped' : isOwn ? 'Owned' : `$${pen.price.toLocaleString()}`;
        return `
          <button class="catalog-row ${pen.id === selected.id ? 'selected' : ''}" data-pen="${pen.id}">
            <span class="pen-mini-silhouette" style="background:linear-gradient(90deg, ${pen.model.bodyColor} 0%, ${pen.model.bodyColor} 72%, ${pen.model.gripColor || pen.model.accentColor} 72%);"></span>
            <div>
              <div class="catalog-row-name">${pen.name}</div>
              <div class="catalog-row-sub">
                <span class="rarity-mark rarity-${pen.rarity}"><span class="rarity-swatch"></span>${this.capitalize(pen.rarity)}</span>
                <span>· ${pen.category}</span>
              </div>
            </div>
            <span class="catalog-row-status ${statusClass}">${statusLabel}</span>
          </button>
        `;
      }).join('');

      const statRows = ['power', 'stability', 'control', 'weight'].map((st) => {
        const upgLvl = this.save.getUpgradeLevel(selected.id, st);
        const upgCost = getUpgradeCost(upgLvl);
        const val = effStats[st];
        const canUpg = owned && upgCost !== null && s.coins >= upgCost;
        return `
          <div class="ruler-stat">
            <div class="ruler-stat-head">
              <span class="ruler-stat-name">${this.capitalize(st)}</span>
              <span class="ruler-stat-val">${val}</span>
            </div>
            <div class="ruler-track"><div class="ruler-fill" style="width:${val}%"></div></div>
            ${owned && isShop
              ? `<button class="upgrade-inline-btn" data-upg="${st}" ${!canUpg ? 'disabled' : ''}>${upgCost !== null ? `Upgrade Lv.${upgLvl + 1} · $${upgCost}` : 'Maxed'}</button>`
              : `<span style="font-size:0.72rem;color:var(--chalk-muted);">Level ${upgLvl}</span>`
            }
          </div>
        `;
      }).join('');

      const skinsHtml = (selected.skins || []).map((sk) => {
        const ownSkin = owned && this.save.hasSkin(selected.id, sk.id);
        const activeSkin = (s.equippedSkins[selected.id] || 'default') === sk.id;
        return `
          <button class="enamel-btn ${this.previewSkinId === sk.id ? 'active' : ''}" data-skin="${sk.id}">
            <span class="enamel-dot" style="background:${sk.bodyColor};"></span>
            ${sk.name}${activeSkin && owned ? ' · On' : ownSkin ? '' : sk.price > 0 ? ` · $${sk.price}` : ''}
          </button>
        `;
      }).join('');

      let primaryAction = '';
      if (owned) {
        const chosenSkin = selected.skins?.find((sk) => sk.id === this.previewSkinId);
        if (chosenSkin && !this.save.hasSkin(selected.id, chosenSkin.id)) {
          primaryAction = `<button class="btn-espresso" id="btn-buy-skin" ${s.coins < chosenSkin.price ? 'disabled' : ''}>Buy Finish · $${chosenSkin.price.toLocaleString()}</button>`;
        } else if (isEquipped && (s.equippedSkins[selected.id] || 'default') === this.previewSkinId) {
          primaryAction = `<button class="btn-espresso" disabled>Equipped</button>`;
        } else {
          primaryAction = `<button class="btn-espresso" id="btn-equip-pen">Equip Pen</button>`;
        }
      } else {
        const canAfford = s.coins >= selected.price && reqOk;
        primaryAction = `<button class="btn-espresso" id="btn-buy-pen" ${!canAfford ? 'disabled' : ''}>
          ${!reqOk ? `Locked · Clear Period ${selected.requiredLevel}` : `Purchase · $${selected.price.toLocaleString()}`}
        </button>`;
      }

      this.root.innerHTML = `
        <div class="boutique-world interactive">
          <header class="boutique-topbar">
            <div class="studio-title-group">
              <h2 class="studio-title">${isShop ? 'Pen Shop' : 'Collection'}</h2>
              <span class="studio-sub">${s.ownedPens.length} of ${PENS.length} in your case</span>
            </div>
            <div class="studio-topbar-right">
              <div class="coin-ledger"><span class="coin-emblem">$</span><span data-coin-val>${s.coins.toLocaleString()}</span></div>
              <button class="icon-btn" id="btn-panel-back">Back</button>
            </div>
          </header>

          <div class="boutique-layout">
            <section class="boutique-stage">
              <div class="stage-top-meta">
                <div>
                  <div class="stage-pen-title">${selected.name}</div>
                  <div class="stage-pen-meta">
                    <span class="rarity-mark rarity-${selected.rarity}"><span class="rarity-swatch"></span>${this.capitalize(selected.rarity)}</span>
                    <span>· ${selected.category}</span>
                    <span>· ${owned ? 'In your case' : selected.unlockText}</span>
                  </div>
                </div>
                <div class="stage-orbit-hint">Drag to inspect</div>
              </div>

              <div class="boutique-canvas-wrap">
                <canvas id="pen-preview-canvas"></canvas>
              </div>

              <div class="ivory-plaque">
                <div class="ruler-stats">${statRows}</div>
                <div class="stage-right-controls">
                  <p class="stage-desc">${selected.description}</p>
                  <div class="skin-swatches">
                    <span class="skin-label">Finish:</span>
                    ${skinsHtml}
                  </div>
                  ${primaryAction}
                </div>
              </div>
            </section>

            <aside class="boutique-catalog">
              <div class="catalog-paper-inner">
                <nav class="catalog-tabs">${tabsHtml}</nav>
                <div class="catalog-list">${rowsHtml}</div>
              </div>
            </aside>
          </div>
        </div>
      `;

      this.bindBackBtn();

      const previewCanvas = document.getElementById('pen-preview-canvas');
      if (previewCanvas) {
        this.preview3D = new PenPreview3D(previewCanvas);
        this.preview3D.setPen(selected, this.previewSkinId);
        // Ensure sizing matches actual flex layout once painted
        requestAnimationFrame(() => this.preview3D?.resize());
      }

      this.root.querySelectorAll('[data-cat]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.audio.playUiClick();
          this.selectedCategory = btn.getAttribute('data-cat');
          this.render();
        });
      });

      this.root.querySelectorAll('[data-pen]').forEach((row) => {
        row.addEventListener('click', () => {
          const nextId = row.getAttribute('data-pen');
          if (nextId === this.selectedPenId) return;
          this.audio.playUiClick();
          this.selectedPenId = nextId;
          this.previewSkinId = this.save.data.equippedSkins[this.selectedPenId] || 'default';
          this.render();
        });
      });

      this.root.querySelectorAll('[data-skin]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.audio.playUiClick();
          this.previewSkinId = btn.getAttribute('data-skin');
          if (owned && this.save.hasSkin(selected.id, this.previewSkinId)) {
            this.save.equipSkin(selected.id, this.previewSkinId);
            this.engine.refreshMenuPen();
          }
          this.render();
        });
      });

      this.root.querySelectorAll('[data-upg]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const stat = btn.getAttribute('data-upg');
          const currLvl = this.save.getUpgradeLevel(selected.id, stat);
          const cost = getUpgradeCost(currLvl);
          const res = this.save.upgradePenStat(selected.id, stat, cost);
          if (res.ok) {
            this.audio.playCoinChime();
            this.showToast(`Upgraded ${this.capitalize(stat)} to Lv.${res.level}`);
            this.render();
          } else {
            this.showToast(res.reason || 'Upgrade failed');
          }
        });
      });

      document.getElementById('btn-buy-pen')?.addEventListener('click', () => {
        const res = this.save.buyPen(selected);
        if (res.ok) {
          this.audio.playCoinChime();
          this.engine.refreshMenuPen();
          this.showToast(`Added ${selected.name} to your case`);
          this.render();
        } else {
          this.showToast(res.reason);
        }
      });

      document.getElementById('btn-buy-skin')?.addEventListener('click', () => {
        const skin = selected.skins.find((sk) => sk.id === this.previewSkinId);
        const res = this.save.buySkin(selected.id, skin);
        if (res.ok) {
          this.audio.playCoinChime();
          this.engine.refreshMenuPen();
          this.showToast(`Unlocked ${skin.name} finish`);
          this.render();
        } else {
          this.showToast(res.reason);
        }
      });

      document.getElementById('btn-equip-pen')?.addEventListener('click', () => {
        this.audio.playUiClick();
        this.save.equipPen(selected.id);
        this.ifOwnedEquipSkin(selected.id, this.previewSkinId);
        this.engine.refreshMenuPen();
        this.showToast(`Equipped ${selected.name}`);
        this.render();
      });
      return;
    }

    if (this.screen === 'scenarios') {
      const cards = SCENARIOS.map((sc) => {
        const unlocked = this.save.isScenarioUnlocked(sc.id);
        const active = s.selectedScenario === sc.id;
        return `
          <div class="scenario-card ${active ? 'active' : ''}">
            <div class="scenario-banner">
              ${renderLevelSceneSVG(sc.id.length, sc.id, { locked: !unlocked })}
            </div>
            <div class="scenario-info">
              <div style="display:flex;justify-content:space-between;align-items:baseline;">
                <span style="font-family:var(--font-display);font-weight:700;font-size:1.05rem;">${sc.name}</span>
                <span style="font-size:0.75rem;color:var(--brass-light);">${sc.subtitle}</span>
              </div>
              <div style="font-size:0.84rem;color:var(--chalk-muted);flex:1;">${sc.description}</div>
              <div style="font-size:0.76rem;color:var(--chalk-muted);">Friction ${Math.round(sc.palette.deskFriction * 100)}% · Bounce ${Math.round(sc.palette.deskRestitution * 100)}%</div>
              ${unlocked
                ? `<button class="${active ? 'btn-chalk' : 'btn-brass'}" style="padding:10px;" data-select-scen="${sc.id}" ${active ? 'disabled' : ''}>${active ? 'Active Classroom' : 'Select Classroom'}</button>`
                : `<button class="btn-brass" style="padding:10px;" data-buy-scen="${sc.id}" ${s.coins < sc.price ? 'disabled' : ''}>Unlock · $${sc.price.toLocaleString()}</button>`
              }
            </div>
          </div>
        `;
      }).join('');

      this.root.innerHTML = this.wrapPanel('Classrooms', `<div class="scenario-grid">${cards}</div>`);
      this.bindBackBtn();

      this.root.querySelectorAll('[data-select-scen]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-select-scen');
          this.audio.playUiClick();
          this.save.selectScenario(id);
          this.engine.loadScenario(getScenarioById(id));
          this.showToast(`Loaded ${getScenarioById(id).name}`);
          this.render();
        });
      });

      this.root.querySelectorAll('[data-buy-scen]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const sc = getScenarioById(btn.getAttribute('data-buy-scen'));
          const res = this.save.buyScenario(sc);
          if (res.ok) {
            this.audio.playCoinChime();
            this.engine.loadScenario(sc);
            this.showToast(`Unlocked ${sc.name}`);
            this.render();
          } else {
            this.showToast(res.reason);
          }
        });
      });
      return;
    }

    if (this.screen === 'profile') {
      const st = s.stats;
      const achHtml = ACHIEVEMENTS.map((a) => {
        const done = a.check(s);
        const claimed = s.claimedAchievements.includes(a.id);
        return `
          <div class="ach-card">
            <div>
              <div style="font-weight:700;">${a.title}</div>
              <div style="font-size:0.8rem;color:var(--chalk-muted);">${a.description}</div>
            </div>
            <div>
              ${claimed
                ? `<span style="color:#7cc493;font-weight:700;font-size:0.82rem;">Claimed</span>`
                : done
                ? `<button class="mini-btn" data-claim-ach="${a.id}">Claim $${a.reward}</button>`
                : `<span style="color:var(--chalk-muted);font-size:0.8rem;">$${a.reward}</span>`
              }
            </div>
          </div>
        `;
      }).join('');

      const body = `
        <div class="settings-row">
          <div><strong>Player Name</strong></div>
          <div style="display:flex;gap:8px;">
            <input class="text-input" id="inp-player-name" value="${this.escapeHtml(s.playerName)}" maxlength="18" />
            <button class="mini-btn" id="btn-save-name">Save</button>
          </div>
        </div>
        <div class="stat-tile-grid" style="margin-top:16px;">
          <div class="stat-tile"><div class="n">${st.totalWins}</div><div class="l">Wins</div></div>
          <div class="stat-tile"><div class="n">${st.totalMatches}</div><div class="l">Matches</div></div>
          <div class="stat-tile"><div class="n">${st.totalKnockouts}</div><div class="l">Knockouts</div></div>
          <div class="stat-tile"><div class="n">${st.bestStreak}</div><div class="l">Best Streak</div></div>
          <div class="stat-tile"><div class="n">${s.completedLevels.length}/${LEVELS.length}</div><div class="l">Levels</div></div>
        </div>
        <h3 style="margin-bottom:10px;font-family:var(--font-display);">Achievements</h3>
        ${achHtml}
      `;
      this.root.innerHTML = this.wrapPanel('Profile', body);
      this.bindBackBtn();

      document.getElementById('btn-save-name')?.addEventListener('click', () => {
        const val = document.getElementById('inp-player-name')?.value?.trim();
        if (val) {
          this.save.data.playerName = val.slice(0, 18);
          this.save.save();
          this.audio.playUiClick();
          this.showToast('Profile name updated');
        }
      });

      this.root.querySelectorAll('[data-claim-ach]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const res = this.save.claimAchievement(btn.getAttribute('data-claim-ach'));
          if (res.ok) {
            this.audio.playCoinChime();
            this.showToast(`Claimed +$${res.reward}`);
            this.render();
          }
        });
      });
      return;
    }

    if (this.screen === 'settings') {
      const cfg = s.settings;
      const body = `
        <div class="settings-row">
          <div><strong>Master Volume</strong></div>
          <input type="range" min="0" max="1" step="0.05" id="rng-master" value="${cfg.masterVolume}" />
        </div>
        <div class="settings-row">
          <div><strong>SFX Volume</strong></div>
          <input type="range" min="0" max="1" step="0.05" id="rng-sfx" value="${cfg.sfxVolume}" />
        </div>
        <div class="settings-row">
          <div><strong>Classroom Ambience</strong></div>
          <input type="range" min="0" max="1" step="0.05" id="rng-amb" value="${cfg.ambienceVolume}" />
        </div>
        <div class="settings-row">
          <div><strong>Graphics Quality</strong></div>
          <select class="text-input" id="sel-gfx">
            <option value="low" ${cfg.graphicsQuality === 'low' ? 'selected' : ''}>Low (Fastest)</option>
            <option value="medium" ${cfg.graphicsQuality === 'medium' ? 'selected' : ''}>Medium</option>
            <option value="high" ${cfg.graphicsQuality === 'high' ? 'selected' : ''}>High (Best Shadows)</option>
          </select>
        </div>
        <div class="settings-row">
          <div><strong>Camera Impact Shake</strong></div>
          <input type="checkbox" id="chk-shake" ${cfg.cameraShake ? 'checked' : ''} style="width:18px;height:18px;accent-color:#c9973e;" />
        </div>
        <div style="margin-top:20px;display:flex;justify-content:flex-end;">
          <button class="btn-chalk" style="border-color:rgba(200,75,49,0.65);color:#f2b5a8;" id="btn-reset-save">Reset Save Data</button>
        </div>
      `;
      this.root.innerHTML = this.wrapPanel('Settings', body, true);
      document.getElementById('btn-panel-back')?.addEventListener('click', () => {
        this.audio.playUiClick();
        if (this.engine.mode === 'paused') this.setScreen('pause');
        else this.setScreen('menu');
      });

      const applyVol = () => {
        const next = {
          masterVolume: parseFloat(document.getElementById('rng-master').value),
          sfxVolume: parseFloat(document.getElementById('rng-sfx').value),
          ambienceVolume: parseFloat(document.getElementById('rng-amb').value),
        };
        this.save.updateSettings(next);
        this.audio.applySettings(next);
      };
      ['rng-master', 'rng-sfx', 'rng-amb'].forEach((id) => {
        document.getElementById(id)?.addEventListener('input', applyVol);
      });

      document.getElementById('sel-gfx')?.addEventListener('change', (e) => {
        const q = e.target.value;
        this.save.updateSettings({ graphicsQuality: q });
        this.engine.loadScenario(this.engine.currentScenario);
        this.showToast(`Graphics set to ${q}`);
      });

      document.getElementById('chk-shake')?.addEventListener('change', (e) => {
        this.save.updateSettings({ cameraShake: e.target.checked });
      });

      document.getElementById('btn-reset-save')?.addEventListener('click', () => {
        this.save.reset();
        this.engine.loadScenario(getScenarioById('traditional'));
        this.engine.refreshMenuPen();
        this.showToast('Save data reset');
        this.setScreen('menu');
      });
    }
  }

  ifOwnedEquipSkin(penId, skinId) {
    if (this.save.hasSkin(penId, skinId)) {
      this.save.equipSkin(penId, skinId);
    }
  }

  wrapPanel(title, bodyHtml, narrow = false) {
    return `
      <div class="panel-backdrop interactive">
        <div class="panel-window ${narrow ? 'narrow' : ''}">
          <div class="panel-header">
            <div style="display:flex;align-items:center;gap:14px;">
              <h2>${title}</h2>
              <div class="coin-ledger" style="padding:5px 11px;font-size:0.86rem;">
                <span class="coin-emblem">$</span><span data-coin-val>${this.save.data.coins.toLocaleString()}</span>
              </div>
            </div>
            <button class="icon-btn" id="btn-panel-back">Back</button>
          </div>
          <div class="panel-body">${bodyHtml}</div>
        </div>
      </div>
    `;
  }

  bindBackBtn() {
    document.getElementById('btn-panel-back')?.addEventListener('click', () => {
      this.audio.playUiClick();
      this.setScreen('menu');
    });
  }

  bindMenuEvents() {
    document.getElementById('btn-play-now')?.addEventListener('click', () => {
      this.audio.playUiClick();
      const nextUnfinished = LEVELS.find((l) => !this.save.data.completedLevels.includes(l.id)) || LEVELS[0];
      this.engine.startMatch(nextUnfinished.id, this.save.data.selectedScenario);
      this.setScreen('hud');
    });
    document.getElementById('btn-levels')?.addEventListener('click', () => {
      this.audio.playUiClick();
      this.setScreen('levels');
    });
    document.getElementById('btn-collection')?.addEventListener('click', () => {
      this.audio.playUiClick();
      this.setScreen('collection');
    });
    document.getElementById('btn-shop')?.addEventListener('click', () => {
      this.audio.playUiClick();
      this.setScreen('shop');
    });
    document.getElementById('btn-scenarios')?.addEventListener('click', () => {
      this.audio.playUiClick();
      this.setScreen('scenarios');
    });
    document.getElementById('btn-profile')?.addEventListener('click', () => {
      this.audio.playUiClick();
      this.setScreen('profile');
    });
    document.getElementById('btn-settings')?.addEventListener('click', () => {
      this.audio.playUiClick();
      this.setScreen('settings');
    });
    document.getElementById('btn-daily')?.addEventListener('click', () => {
      const res = this.save.claimDailyReward();
      if (res.ok) {
        this.audio.playCoinChime();
        this.showToast(`Day ${res.streak} reward: +$${res.reward}`);
        this.render();
      } else {
        this.showToast(res.reason);
      }
    });
  }

  capitalize(s) {
    return String(s || '').replace(/^./, (c) => c.toUpperCase());
  }

  escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[c]);
  }
}
