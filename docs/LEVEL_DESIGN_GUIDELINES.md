# 🗺️ 《火柴人戰爭：二戰前線》特色關卡設計邏輯與擴充規範
> **文件版本**：v1.0  
> **適用範圍**：所有未來新增之戰役大關、小關模板與戰場環境詞綴（Level Modifiers）

---

> [!CAUTION]
> ## 🚨 強制警示標語：以後凡是要新增關卡，請務必先完整閱讀本文件！
> **嚴禁新增只有「敵軍血量變厚、出兵變快」的無聊換皮關卡！**  
> **【絕對鐵律】每一個關卡都必須具備至少一項明確且可感知的專屬「戰場特性／詞綴」（No Trait, No Level）！**  
> 每一座新戰役都必須具備 **「專屬視覺美學主題」＋「至少 1 項可改變玩家編隊與操作決策的戰場特性」**，並與遊戲的 **生理／心理壓力系統** 產生真實互動。

---

## 一、關卡「美觀」設計四要素（Visual Aesthetics）

為了讓每一關截圖都像一張獨立的二戰電影劇照，新增 `theme` 時必須完整配置以下 4 層視覺（於 `src/renderer.js`）：
1. **天空與光影色溫（Sky & Mood）**：
   - 依戰區設定專屬 4 段漸層色盤（例：諾曼第海藍灰、柏林焦紅火海、阿拉曼金黃沙海、瘟疫區陰鬱墨綠）。
2. **多層視差地標（Parallax Landmarks）**：
   - 遠景層（艦隊／遠山／鐵橋）、中景層（松林／沙丘／工廠煙囪／廢墟）、近景層（0.58x 速半履帶車／斷牆／鐵絲網）。
3. **動態大氣粒子（Weather & Atmosphere）**：
   - 降雪／暴風雪、沙塵暴、餘燼火星、瘟疫毒霧孢子、防空探照燈與爆炸天際閃光（`skyFlash`）。
4. **地形掩體配置（Cover Topology & Special Terrains）**：
   - 依真實地理配置專屬地形：`trenches`（塹壕）、`lowWalls`（可破壞矮牆）、`mudZone`（泥濘／流沙／陡坡緩速）、`hedgehogs`（海灘／橋頭／庫爾斯克反戰車拒馬，戰車經過減速 -45%）、`craterFields`（大彈坑群，步兵進坑減傷 25%）、`hazardZones`（瘟疫毒沼／硫磺火山裂縫）。

---

## 二、關卡「特色」五大戰術維度（Gameplay Modifiers）

設計關卡時，請從以下 5 個維度挑選或混搭詞綴，強迫玩家調整「出戰編隊、心理特質與技能」：

| 維度 | 詞綴參數（`config.js`） | 戰場機制與心理學連動 |
| :--- | :--- | :--- |
| **1. 友軍助陣詞綴** | `localMilitia: { interval, units }` | **當地志願軍**：每隔一段時間免費從我方陣線湧出當地民兵助陣（附帶台詞氣泡），適合打造「協同推進」或「掩護弱小友軍」的史詩感。 |
| **2. 敵方制空／壓制** | `enemyAirSuperiority: { interval }` | **敵方取得制空權**：敵軍俯衝轟炸機定期鎖定我方密集前線投彈（提前 1.4s 地面紅圈預警），迫使玩家靈活拉扯陣型、使用煙霧彈或避開堆兵。 |
| **3. 心理與生理環境** | `plagueRate: 3.8` | **當地瘟疫／精神高壓**：戰場毒霧使我方步兵每秒持續累積心理壓力（壓力條飆升），考驗醫護兵 **PIES 介入降壓**、軍官光環與抗壓心理特質（宿命論／千碼凝視）。 |
| **4. 氣候與地形阻礙** | `hasBlizzard`、`hasSandstorm`、`mudZone` | 暴風雪／沙塵暴縮減遠程射程；泥濘地帶減緩步兵移速，突顯突擊兵與戰車價值。 |
| **5. 經濟與兵種主場** | `centerFlagBonusMult`、`sniperRangeBonus`、`randomShells` | 中央雙倍軍費搶奪戰、狙擊手主場增益、或無差別流彈紅圈砲擊。 |

---

## 三、⚠️ 新增關卡強制工程檢查清單（Developer Checklist）

每次新增戰役關卡時，請逐項勾選確認，**缺一不可**：

- [ ] **1. 戰役定義與 3 小關相容**（`src/config.js`）：
  - 於 `CAMPAIGN_LEVELS` 新增關卡物件，填寫 `id`、`theme`、`terrainLabel`、`terrainDesc`、專屬詞綴與 `boss`。
  - 於 `COMMANDER_TELEGRAMS.openings[levelId]` 撰寫該戰役 3 個小關的開場指揮官電報。
- [ ] **2. 專屬視覺渲染**（`src/renderer.js`）：
  - 在 `drawSkyAndParallax`、`drawGround` 與 `drawWeatherOverlay` 補齊新 `theme` 的色調、地標與氛圍粒子，禁止直接沿用完全一樣的貼圖色盤。
- [ ] **3. 詞綴邏輯實作**（`src/engine.js`）：
  - 在 `updateTerrainEvents(dt)` 與 `updateSupportEffects(dt)` 實作任何新詞綴，並同步更新 `testerUnlockAllStages()` 的最大關卡數（目前為 `CAMPAIGN_LEVELS.length * 3`）。
- [ ] **4. 戰略地圖節點與文字同步**（`index.html` & `src/ui.js`）：
  - 在 `src/ui.js` 的 `nodeCoords` 陣列加入新戰役座標（`left`, `top`, `short`），並檢查 `index.html` 的地圖 SVG 路線與設定面板的總關卡數文案。
  - 更新 `index.html` 靜態資源版本號（`?v=...`）。
- [ ] **5. 語法與回歸驗證**：
  - 執行 `node --check` 確認所有 `src/*.js` 零語法錯誤後再推送至 GitHub Pages。
