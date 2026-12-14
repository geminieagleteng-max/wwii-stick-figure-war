---
trigger: always_on
description: Trigger formulaic art beautification audit and 1B approval workflow whenever the user asks to beautify existing game assets (美化現有的物品 / 美化地圖 / 美化角色 / 美化地形).
---

# Art Beautification Protocol Rule

When the user says **「美化現有的物品」** (or variations such as 「美化地圖」、「美化角色」、「美化地形」、「美化物件」):

1. **MUST read and strictly follow** `docs/ART_BEAUTIFY_PROTOCOL.md` in the workspace.
2. **Step 1 (Audit Scan)**: Inspect recent changes (`git log -n 10 --stat`) and compare `src/config.js` against `src/renderer.js` to identify newly added or visually rough maps (`theme`), characters (`UNIT_TYPES` and Lv.3/Lv.5 specializations), and special terrains/objects (`hedgehogs`, `craterFields`, `hazardZones`, etc.).
3. **Step 2 (1B Approval Gate — 先點菜再動工)**: **DO NOT edit any code yet.** Present a ranked **Top 3–5 Beautification Menu** (showing target, current weakness, and concrete L1–L4 upgrade plan) and stop to wait for the user to choose which items to beautify.
4. **Step 3 (Execute L1–L4 & Invariants)**: After the user approves, apply the 4-layer formula (L1 Silhouette & Proportions, L2 Shading & Rim Lighting, L3 Micro-Animations & Atmosphere, L4 60FPS / `node --check` / `?v=...` cache-bust / `git push`), while strictly obeying all Art Invariants:
   - Never use non-uniform `ctx.scale(sx, sy)` on stickmen (use uniform `scaleY` + `lineWidth`/torso bulk).
   - Medic red cross emblem stays ONLY on the helmet.
   - Rarity colors: R = Blue (`#60a5fa`), SR = Purple (`#a855f7`), SSR = Gold (`#facc15`).
