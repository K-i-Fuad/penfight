// Environmental artwork renderer for all 8 campaign school locations.
// Uses real painted illustration plate for Level 2 (Recess Rivalry) and crafted
// location-specific SVG dioramas for the remaining stages (zero baked text).

export function renderLevelSceneSVG(levelId, scenarioId, { locked = false } = {}) {
  // Use our real painted courtyard veranda illustration for Level 2 (Recess Rivalry)
  if (levelId === 2) {
    return `
      <div class="level-photo-wrap ${locked ? 'is-locked' : ''}">
        <img src="/art/level_2.jpg" alt="Recess Rivalry school courtyard" class="level-photo-img" loading="lazy" />
        ${locked ? `<div class="photo-lock-overlay"><svg viewBox="0 0 48 48" width="40" height="40"><circle cx="24" cy="24" r="21" fill="#2a241d" stroke="#c9973e" stroke-width="2"/><path d="M17 22 v-5 a7 7 0 0 1 14 0 v5" fill="none" stroke="#e5c37a" stroke-width="2.4"/><rect x="14" y="22" width="20" height="14" rx="2" fill="#c9973e"/></svg></div>` : ''}
      </div>
    `;
  }

  const scenes = {
    1: {
      wall: '#e6d8bd', wainscot: '#8f653f', sky: '#a9d5ef', sun: '#fff1bd',
      board: '#224a38', desk: '#a46936', deskEdge: '#613817', beam: '0.28', mode: 'back_bench',
    },
    3: {
      wall: '#e7edf0', wainscot: '#bcc7d0', sky: '#9bd8f7', sun: '#ffffff',
      board: '#f2f5f7', desk: '#cfa97c', deskEdge: '#8d6c44', beam: '0.22', mode: 'modern',
    },
    4: {
      wall: '#c7b08e', wainscot: '#593923', sky: '#d4c3a4', sun: '#f5d292',
      board: '#1b2923', desk: '#704122', deskEdge: '#3e210f', beam: '0.25', mode: 'old_wood',
    },
    5: {
      wall: '#d5e2e7', wainscot: '#5c7c8d', sky: '#1e2c3e', sun: '#d8f2ff',
      board: '#14393b', desk: '#96a5ae', deskEdge: '#485861', beam: '0.18', mode: 'coaching',
    },
    6: {
      wall: '#e2e2df', wainscot: '#949aa3', sky: '#b8c3ce', sun: '#f6f8fa',
      board: '#273545', desk: '#ae8a5e', deskEdge: '#6c5030', beam: '0.16', mode: 'exam',
    },
    7: {
      wall: '#cf9d78', wainscot: '#5d3423', sky: '#e87938', sun: '#ffd382',
      board: '#1e362a', desk: '#904e27', deskEdge: '#4d2610', beam: '0.34', mode: 'sunset',
    },
    8: {
      wall: '#d7a97e', wainscot: '#4e2f1d', sky: '#f0893f', sun: '#ffe1a3',
      board: '#1a3327', desk: '#8d5329', deskEdge: '#44230e', beam: '0.36', mode: 'championship',
    },
  };

  const p = scenes[levelId] || scenes[1];
  const uid = `l${levelId}_${scenarioId}`;

  return `
  <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg" class="scene-svg ${locked ? 'is-locked' : ''}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <clipPath id="w-${uid}">
        ${p.mode === 'old_wood'
          ? `<path d="M214 96 V46 A38 30 0 0 1 290 46 V96 Z"/>`
          : `<rect x="216" y="20" width="80" height="78" rx="2"/>`
        }
      </clipPath>
      <linearGradient id="sky-${uid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${p.sky}"/>
        <stop offset="100%" stop-color="${p.sun}"/>
      </linearGradient>
    </defs>

    <!-- Wall & wainscoting -->
    <rect width="320" height="180" fill="${p.wall}" />
    <rect y="106" width="320" height="74" fill="${p.wainscot}" />
    <rect y="104" width="320" height="4" fill="rgba(0,0,0,0.22)" />
    <rect y="142" width="320" height="38" fill="rgba(22,16,10,0.3)" />

    <!-- Subtle wood-panel vertical grooves on wainscoting -->
    ${[40, 80, 120, 160, 200, 240, 280].map((x) => `<line x1="${x}" y1="108" x2="${x}" y2="142" stroke="rgba(0,0,0,0.12)" stroke-width="1"/>`).join('')}

    <!-- Chalkboard / Whiteboard -->
    <rect x="26" y="24" width="152" height="72" rx="2" fill="${p.deskEdge}" />
    <rect x="31" y="29" width="142" height="62" fill="${p.board}" />
    <rect x="24" y="96" width="156" height="5" fill="${p.deskEdge}" />
    ${p.mode === 'modern'
      ? `<line x1="44" y1="45" x2="112" y2="45" stroke="#2c6eb5" stroke-width="2.6" stroke-linecap="round" opacity="0.72"/>
         <line x1="44" y1="58" x2="142" y2="58" stroke="#334155" stroke-width="2" stroke-linecap="round" opacity="0.45"/>
         <line x1="44" y1="71" x2="96" y2="71" stroke="#c84b31" stroke-width="2.2" stroke-linecap="round" opacity="0.62"/>`
      : `<line x1="44" y1="45" x2="118" y2="45" stroke="#f2ede0" stroke-width="2" stroke-linecap="round" opacity="0.52"/>
         <line x1="44" y1="58" x2="148" y2="58" stroke="#f2ede0" stroke-width="1.5" stroke-linecap="round" opacity="0.34"/>
         <polygon points="134,80 160,80 134,62" fill="none" stroke="#e5c37a" stroke-width="1.6" opacity="0.6"/>`
    }

    <!-- Window frame + sky -->
    ${p.mode === 'old_wood'
      ? `<path d="M210 100 V46 A42 34 0 0 1 294 46 V100 Z" fill="${p.deskEdge}"/>`
      : `<rect x="212" y="16" width="88" height="86" rx="2" fill="${p.deskEdge}"/>`
    }
    <g clip-path="url(#w-${uid})">
      <rect x="210" y="16" width="90" height="88" fill="url(#sky-${uid})" />
      ${p.mode === 'sunset' || p.mode === 'championship'
        ? `<circle cx="256" cy="78" r="24" fill="#ffe6a8" opacity="0.9"/>
           <rect x="212" y="82" width="88" height="20" fill="#5e2e20" opacity="0.6"/>`
        : p.mode === 'coaching'
        ? `<circle cx="272" cy="36" r="6" fill="#eef6ff" opacity="0.75"/>
           <rect x="212" y="74" width="88" height="26" fill="#131c29" opacity="0.82"/>`
        : `<circle cx="270" cy="38" r="14" fill="${p.sun}" opacity="0.88"/>
           <path d="M212 88 Q242 74 268 84 T300 80 V104 H212 Z" fill="#5c7f57" opacity="0.45"/>`
      }
      <rect x="254" y="16" width="4" height="88" fill="${p.deskEdge}" />
      <rect x="212" y="56" width="88" height="4" fill="${p.deskEdge}" />
    </g>

    <!-- Diagonal Sunlight or Tube Lamp Beams -->
    ${p.mode === 'coaching'
      ? `<rect x="52" y="8" width="76" height="6" rx="2" fill="#eefaff"/>
         <polygon points="52,14 128,14 180,156 10,156" fill="#dff6ff" opacity="${p.beam}"/>
         <rect x="192" y="8" width="76" height="6" rx="2" fill="#eefaff"/>`
      : `<polygon points="216,20 296,20 180,180 42,180" fill="${p.sun}" opacity="${p.beam}"/>`
    }

    <!-- Wall Clock -->
    <circle cx="195" cy="34" r="11" fill="#f7f2e5" stroke="${p.deskEdge}" stroke-width="2"/>
    <line x1="195" y1="34" x2="195" y2="27" stroke="#222" stroke-width="1.6" stroke-linecap="round"/>
    <line x1="195" y1="34" x2="201" y2="36" stroke="#c84b31" stroke-width="1.5" stroke-linecap="round"/>

    <!-- Championship Pennant Bunting on Level 8 -->
    ${p.mode === 'championship'
      ? `<path d="M0 10 Q160 38 320 10" fill="none" stroke="#44230e" stroke-width="1.5"/>
         <polygon points="40,16 62,19 52,38" fill="#c9973e"/>
         <polygon points="90,22 112,24 102,43" fill="#c84b31"/>
         <polygon points="148,26 170,26 159,45" fill="#c9973e"/>
         <polygon points="208,24 230,22 219,42" fill="#2c6eb5"/>
         <polygon points="258,19 280,16 268,36" fill="#c9973e"/>`
      : ''
    }

    <!-- Exam Hall rows of neat desks -->
    ${p.mode === 'exam'
      ? `<rect x="44" y="122" width="52" height="10" fill="${p.desk}" stroke="${p.deskEdge}" stroke-width="1"/>
         <rect x="134" y="122" width="52" height="10" fill="${p.desk}" stroke="${p.deskEdge}" stroke-width="1"/>
         <rect x="224" y="122" width="52" height="10" fill="${p.desk}" stroke="${p.deskEdge}" stroke-width="1"/>`
      : ''
    }

    <!-- Hero Wooden Fighting Desk -->
    <polygon points="34,132 286,132 316,180 4,180" fill="${p.desk}" stroke="${p.deskEdge}" stroke-width="1.6"/>
    <line x1="160" y1="132" x2="160" y2="180" stroke="#fff8e8" stroke-width="1.6" stroke-dasharray="6 5" opacity="0.48"/>

    <!-- Opposing Pens resting parallel to the middle line -->
    <g transform="translate(106,154) rotate(-80)">
      <rect x="-24" y="-3.2" width="46" height="6.4" rx="2" fill="#2c6eb5" stroke="#183f6b" stroke-width="1"/>
      <polygon points="22,-3.2 30,0 22,3.2" fill="#e2e8f0"/>
    </g>
    <g transform="translate(214,154) rotate(80)">
      <rect x="-22" y="-3.2" width="46" height="6.4" rx="2" fill="#c84b31" stroke="#7a2515" stroke-width="1"/>
      <polygon points="-22,-3.2 -30,0 -22,3.2" fill="#e2e8f0"/>
    </g>

    <!-- Soft analog vignette -->
    <rect width="320" height="180" fill="rgba(0,0,0,0.06)"/>
    ${locked
      ? `<rect width="320" height="180" fill="rgba(24, 21, 16, 0.44)"/>
         <g transform="translate(160,84)">
           <circle r="22" fill="#2a241d" stroke="#c9973e" stroke-width="1.8" opacity="0.94"/>
           <path d="M-7 -2 v-5 a7 7 0 0 1 14 0 v5" fill="none" stroke="#e5c37a" stroke-width="2.2"/>
           <rect x="-10" y="-2" width="20" height="14" rx="2" fill="#c9973e"/>
         </g>`
      : ''
    }
  </svg>`;
}
