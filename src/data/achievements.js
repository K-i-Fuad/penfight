export const ACHIEVEMENTS = [
  {
    id: 'first_win',
    title: 'Bench Rookie',
    description: 'Win your first match.',
    reward: 150,
    check: (s) => s.stats.totalWins >= 1,
  },
  {
    id: 'win_streak_3',
    title: 'Unstoppable',
    description: 'Reach a 3-match win streak.',
    reward: 350,
    check: (s) => s.stats.bestStreak >= 3,
  },
  {
    id: 'ko_10',
    title: 'Desk Sweeper',
    description: 'Score 10 knockouts.',
    reward: 300,
    check: (s) => s.stats.totalKnockouts >= 10,
  },
  {
    id: 'collector_3',
    title: 'Pencil Case Pro',
    description: 'Own 3 different pens.',
    reward: 250,
    check: (s) => s.ownedPens.length >= 3,
  },
  {
    id: 'collector_6',
    title: 'Master Collector',
    description: 'Own 6 different pens.',
    reward: 600,
    check: (s) => s.ownedPens.length >= 6,
  },
  {
    id: 'upgrader',
    title: 'Tuned & Ready',
    description: 'Upgrade any pen stat 3 times.',
    reward: 220,
    check: (s) => {
      let total = 0;
      for (const u of Object.values(s.penUpgrades || {})) {
        total += (u.power || 0) + (u.stability || 0) + (u.control || 0) + (u.weight || 0);
      }
      return total >= 3;
    },
  },
  {
    id: 'campaign_half',
    title: 'Class Topper',
    description: 'Complete 4 campaign levels.',
    reward: 500,
    check: (s) => s.completedLevels.length >= 4,
  },
  {
    id: 'campaign_all',
    title: 'Classroom Legend',
    description: 'Beat all 8 campaign levels.',
    reward: 1500,
    check: (s) => s.completedLevels.length >= 8,
  },
];
