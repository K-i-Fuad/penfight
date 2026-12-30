# Pen Fight 3D — Classroom Championship

A browser-based 3D school desk pen fighting game built with **Three.js**, **Rapier 3D** physics, procedural Web Audio sound, and **Vite**.

## Features

- **3D Classroom Arena:** Sunlit wooden fighting bench with wood grain, scratches, blackboard/whiteboard, windows, fans, clock, books, and animated student spectators.
- **Rigid-Body Physics:** Exact contact-point impulse and torque (`τ = r × F`) powered by Rapier 3D. Grab and flick from any point along your pen for straight drives or spin shots.
- **8-Period Campaign:** Presented as a sunlit school corridor noticeboard with 8 escalating AI opponents and a wooden clipboard match dossier.
- **Heritage Pen Shop & Collection:** 12 distinct 3D pens with multiple finishes, live drag-to-orbit 3D showcase over a velvet tray and walnut-and-brass stand, and stat upgrades (`Power`, `Stability`, `Control`, `Weight`).
- **6 Classrooms:** Traditional, Modern, Old Wooden, Coaching Centre, Examination Hall, and Evening Classroom — each with unique lighting, friction, and bounce.
- **Procedural Audio & Local Saves:** Built-in Web Audio SFX/ambience and versioned `localStorage` persistence (`penfight3d_save_v1`).

## Tech Stack

- **Rendering:** Three.js (`three`)
- **Physics:** Rapier 3D (`@dimforge/rapier3d-compat`)
- **Build Tool:** Vite (`vite`)
- **Hosting:** Static build compatible with Cloudflare Pages (free tier)

## Local Development

```bash
npm install
npm run dev
```

Build for production and preview locally:

```bash
npm run build
npm run preview
```

## Controls

- **Mouse / Touch:** Click or touch anywhere along your pen, drag back to aim and charge power, then release to flick.
- **`C`:** Cycle camera preset (`angled`, `overhead`, `low`).
- **`Esc`:** Pause / close active overlay.

## Deploying to Cloudflare Pages (Free)

- **Framework preset:** Vite
- **Build command:** `npm run build`
- **Build output directory:** `dist`
- **Root directory:** `/` (leave empty)
- **Node.js version:** `20` or `22` (project uses Node `24` locally)
- **Environment variables:** None required (100% client-side static app).
