// Versioned localStorage save system with safe migration & economy guards.

import { ACHIEVEMENTS } from '../data/achievements.js';

const SAVE_KEY = 'penfight3d_save_v1';
const SCHEMA_VERSION = 1;

function createDefaultSave() {
  return {
    version: SCHEMA_VERSION,
    playerName: 'Champion',
    coins: 350, // Enough to try an upgrade or save for a new pen quickly
    ownedPens: ['classic_blue'],
    equippedPen: 'classic_blue',
    ownedSkins: { classic_blue: ['default'] },
    equippedSkins: { classic_blue: 'default' },
    penUpgrades: {},
    completedLevels: [],
    unlockedScenarios: ['traditional'],
    selectedScenario: 'traditional',
    claimedAchievements: [],
    dailyReward: {
      lastClaimDate: null,
      streak: 0,
    },
    stats: {
      totalMatches: 0,
      totalWins: 0,
      totalLosses: 0,
      totalKnockouts: 0,
      currentStreak: 0,
      bestStreak: 0,
      totalCoinsEarned: 350,
    },
    settings: {
      masterVolume: 0.75,
      sfxVolume: 0.9,
      ambienceVolume: 0.55,
      graphicsQuality: 'high', // 'low' | 'medium' | 'high'
      cameraShake: true,
    },
  };
}

function mergeDeep(defaults, saved) {
  const result = { ...defaults };
  if (!saved || typeof saved !== 'object') return result;
  for (const key of Object.keys(defaults)) {
    if (saved[key] === undefined || saved[key] === null) continue;
    if (
      typeof defaults[key] === 'object' &&
      !Array.isArray(defaults[key]) &&
      typeof saved[key] === 'object' &&
      !Array.isArray(saved[key])
    ) {
      result[key] = mergeDeep(defaults[key], saved[key]);
    } else {
      result[key] = saved[key];
    }
  }
  return result;
}

export class SaveManager {
  constructor() {
    this.data = this.load();
    this.listeners = new Set();
  }

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    for (const fn of this.listeners) {
      try { fn(this.data); } catch (_) { /* ignore UI subscriber errors */ }
    }
  }

  load() {
    const defaults = createDefaultSave();
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      const merged = mergeDeep(defaults, parsed);
      merged.version = SCHEMA_VERSION;
      if (!merged.ownedPens.includes('classic_blue')) merged.ownedPens.unshift('classic_blue');
      if (!merged.unlockedScenarios.includes('traditional')) merged.unlockedScenarios.unshift('traditional');
      if (merged.coins < 0 || Number.isNaN(merged.coins)) merged.coins = 0;
      return merged;
    } catch {
      return defaults;
    }
  }

  save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.data));
    } catch {
      // Storage may be full or unavailable; keep in-memory state.
    }
    this.emit();
  }

  reset() {
    this.data = createDefaultSave();
    this.save();
  }

  addCoins(amount) {
    if (amount <= 0) return;
    this.data.coins += Math.round(amount);
    this.data.stats.totalCoinsEarned += Math.round(amount);
    this.save();
  }

  spendCoins(amount) {
    const cost = Math.round(amount);
    if (cost < 0 || this.data.coins < cost) return false;
    this.data.coins -= cost;
    this.save();
    return true;
  }

  hasPen(penId) {
    return this.data.ownedPens.includes(penId);
  }

  buyPen(pen) {
    if (this.hasPen(pen.id)) return { ok: false, reason: 'Already owned' };
    if (pen.requiredLevel && !this.data.completedLevels.includes(pen.requiredLevel)) {
      return { ok: false, reason: `Complete Level ${pen.requiredLevel} first` };
    }
    if (!this.spendCoins(pen.price)) {
      return { ok: false, reason: 'Not enough coins' };
    }
    this.data.ownedPens.push(pen.id);
    this.data.ownedSkins[pen.id] = ['default'];
    this.data.equippedSkins[pen.id] = 'default';
    this.data.equippedPen = pen.id;
    this.save();
    return { ok: true };
  }

  equipPen(penId) {
    if (!this.hasPen(penId)) return false;
    this.data.equippedPen = penId;
    this.save();
    return true;
  }

  hasSkin(penId, skinId) {
    if (skinId === 'default') return true;
    return (this.data.ownedSkins[penId] || []).includes(skinId);
  }

  buySkin(penId, skin) {
    if (!this.hasPen(penId)) return { ok: false, reason: 'Own this pen first' };
    if (this.hasSkin(penId, skin.id)) return { ok: false, reason: 'Already owned' };
    if (!this.spendCoins(skin.price)) return { ok: false, reason: 'Not enough coins' };
    if (!this.data.ownedSkins[penId]) this.data.ownedSkins[penId] = ['default'];
    this.data.ownedSkins[penId].push(skin.id);
    this.data.equippedSkins[penId] = skin.id;
    this.save();
    return { ok: true };
  }

  equipSkin(penId, skinId) {
    if (!this.hasPen(penId) || !this.hasSkin(penId, skinId)) return false;
    this.data.equippedSkins[penId] = skinId;
    this.save();
    return true;
  }

  getUpgradeLevel(penId, stat) {
    return this.data.penUpgrades[penId]?.[stat] || 0;
  }

  upgradePenStat(penId, stat, cost) {
    if (!this.hasPen(penId)) return { ok: false, reason: 'Not owned' };
    const curr = this.getUpgradeLevel(penId, stat);
    if (curr >= 5) return { ok: false, reason: 'Max level' };
    if (!this.spendCoins(cost)) return { ok: false, reason: 'Not enough coins' };
    if (!this.data.penUpgrades[penId]) {
      this.data.penUpgrades[penId] = { power: 0, stability: 0, control: 0, weight: 0 };
    }
    this.data.penUpgrades[penId][stat] = curr + 1;
    this.save();
    return { ok: true, level: curr + 1 };
  }

  isScenarioUnlocked(scenarioId) {
    return this.data.unlockedScenarios.includes(scenarioId);
  }

  unlockScenario(scenarioId) {
    if (!this.data.unlockedScenarios.includes(scenarioId)) {
      this.data.unlockedScenarios.push(scenarioId);
      this.save();
    }
  }

  buyScenario(scenario) {
    if (this.isScenarioUnlocked(scenario.id)) return { ok: false, reason: 'Already unlocked' };
    if (!this.spendCoins(scenario.price)) return { ok: false, reason: 'Not enough coins' };
    this.data.unlockedScenarios.push(scenario.id);
    this.data.selectedScenario = scenario.id;
    this.save();
    return { ok: true };
  }

  selectScenario(scenarioId) {
    if (!this.isScenarioUnlocked(scenarioId)) return false;
    this.data.selectedScenario = scenarioId;
    this.save();
    return true;
  }

  recordMatchResult({ levelId, won, knockouts, rewardCoins, unlocksScenario }) {
    this.data.stats.totalMatches += 1;
    this.data.stats.totalKnockouts += knockouts;
    let firstWin = false;
    if (won) {
      this.data.stats.totalWins += 1;
      this.data.stats.currentStreak += 1;
      if (this.data.stats.currentStreak > this.data.stats.bestStreak) {
        this.data.stats.bestStreak = this.data.stats.currentStreak;
      }
      if (!this.data.completedLevels.includes(levelId)) {
        this.data.completedLevels.push(levelId);
        firstWin = true;
      }
      if (unlocksScenario) {
        this.data.unlockedScenarios.includes(unlocksScenario) ||
          this.data.unlockedScenarios.push(unlocksScenario);
      }
      this.data.coins += Math.round(rewardCoins);
      this.data.stats.totalCoinsEarned += Math.round(rewardCoins);
    } else {
      this.data.stats.totalLosses += 1;
      this.data.stats.currentStreak = 0;
      const consolation = Math.max(25, Math.round(rewardCoins * 0.2));
      this.data.coins += consolation;
      this.data.stats.totalCoinsEarned += consolation;
    }
    this.save();
    return { firstWin, newlyClaimable: this.getClaimableAchievements() };
  }

  canClaimDailyReward() {
    const today = new Date().toISOString().slice(0, 10);
    return this.data.dailyReward.lastClaimDate !== today;
  }

  claimDailyReward() {
    if (!this.canClaimDailyReward()) return { ok: false, reason: 'Already claimed today' };
    const today = new Date();
    const todayStr = today.toISOString().slice(0, 10);
    const yesterday = new Date(today.getTime() - 86400000).toISOString().slice(0, 10);
    const nextStreak = this.data.dailyReward.lastClaimDate === yesterday
      ? (this.data.dailyReward.streak % 7) + 1
      : 1;
    const reward = 100 + nextStreak * 45;
    this.data.dailyReward.lastClaimDate = todayStr;
    this.data.dailyReward.streak = nextStreak;
    this.addCoins(reward);
    return { ok: true, reward, streak: nextStreak };
  }

  getClaimableAchievements() {
    return ACHIEVEMENTS.filter(
      (a) => !this.data.claimedAchievements.includes(a.id) && a.check(this.data)
    );
  }

  claimAchievement(id) {
    const ach = ACHIEVEMENTS.find((a) => a.id === id);
    if (!ach) return { ok: false };
    if (this.data.claimedAchievements.includes(id)) return { ok: false };
    if (!ach.check(this.data)) return { ok: false };
    this.data.claimedAchievements.push(id);
    this.addCoins(ach.reward);
    return { ok: true, reward: ach.reward };
  }

  updateSettings(partial) {
    this.data.settings = { ...this.data.settings, ...partial };
    this.save();
  }
}
