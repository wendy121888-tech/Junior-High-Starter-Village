# 國中新生村 V2.0
## Daily Growth Journey｜每日成長旅程

**記錄每一天的努力，看見每一步的成長。**

國中新生面對課業、作息與人際關係的改變，需要一個可以回顧自己、練習安排下一步的地方。這本成長手帳讓學生決定每天想留下什麼。沒有紀錄的日子不推定為退步，也不做同儕排名。

### 從一天到一週

1. 在月曆選日期，安排考試、作業或活動。過去可以補登，未來只能規劃行程。
2. 從時間掌控、觀念理解、作業穩定、情緒韌性、社交探索的 50 項行動中自由複選，或建立自己的行動。另可記下多筆成績、多種心情與小進步。
3. 用雷達圖看各構面的行動次數，依科目及評量類型回顧趨勢。每次有效行動 10 XP，各構面每日最多三次，獨立小進步每日另計一次，每 100 XP 升一級。呼吸練習與對應任務共用計分識別。成績、情緒和行程不計分。
4. 在週報回顧星期一至星期日或自選期間，選一件下週願意試的事。分享僅限單一支持主題，經預覽、確認後才開放複製。撤回無法追回已複製的文字。

### 團隊 Skill 如何整合

依倉庫可查的四份 Skill 說明整理，未推定個人署名或研究成效。

| Skill | 在此版本的用途 |
| --- | --- |
| [starter-checklist](.gemini/skills/starter-checklist/SKILL.md) | 保留 V1 清單相容與舊證據。V2 日常入口改用彈性行動。 |
| [Radar Report UX Review](.opencode/skills/radar-report-ux/SKILL.md) | 雷達與週報的資訊層次、空白狀態、鼓勵式文案與響應式設計。 |
| [vision-scene-decoder](skills/vision-scene-decoder/SKILL.md) | 課表、聯絡簿及考卷提供固定範例，學生可參照本機圖片自行描述問題。 |
| [transition-insights](skills/transition-insights/SKILL.md) | 適應導航、陪伴、安全優先分流及親師支持摘要。 |

[教育知識庫](skills/transition-insights/references/educational-theories.json)整合階段與環境適配、成長型思維、自我效能、自我調整學習及鷹架理論。本地規則先檢查安全訊號，再依困難提供提問及可行的小步驟。遇到可能的危機，先引導尋求可信任成人的協助。這項工具不能進行心理診斷或取代專業協助。

### 架構與資料邊界

React 與 TypeScript 介面共用選取日期。Controller 驗證候選資料、比對版本與原始內容，再保存及重讀確認。GrowthStore V2 以本地日曆日期索引，每日一份紀錄。月曆、XP、圖表與週報從紀錄即時計算。

- LocalStorage 的 `jh_village_growth_v2` 僅限目前瀏覽器設定檔及網站來源。不同網址來源、裝置或瀏覽器不會同步。共用裝置可能讓其他人看到資料。清除網站資料可能永久遺失紀錄，目前沒有使用者安全匯出與匯入功能。
- 同來源有舊資料時先確認移轉預覽。保留 V1 原始資料，有可靠日期才放入當日，無日期成果另外封存，舊 XP 分列。衝突時停寫，待保存內容與草稿可能因重新整理遺失。跨分頁比對無法提供原子寫入保證。
- **校園學習模式**使用本地規則。小晴、阿哲、米粒提供陪練及樹洞回饋，最近六輪僅暫留記憶體。切換角色或模式會清除對話。
- **多模態**支援文字、可編輯語音草稿、確認送出、朗讀與停止。瀏覽器語音服務可能在外部處理音訊或文字。圖片僅本機重新編碼及預覽，模擬範例不分析照片。
- **成人研究展示**目前鎖定。校園版沒有雲端建議入口，三個模型端點皆拒絕服務。保留的 Vertex AI 程式須另行審查，限授權成人與虛構資料，需完成服務資格、身分、共用 Redis 配額、預算與實測。勿在前端放置憑證。

### 本機執行與發布

使用 Node 22.24 與 npm。首次取得專案時使用 `npm ci`，再執行 `npm run dev`，開啟終端顯示的網址。校園版不需模型金鑰。

- GitHub Pages 使用 `npm run build`，預設路徑為 `/Junior-High-Starter-Village/`，以 `npm run preview` 預覽。既有工作流程在 main 推送時會部署，取得正式發布核准前請勿觸發。
- Vercel 使用專案根目錄、Node 22、建置指令 `npm run build` 與輸出目錄 `dist`。可用 `VERCEL=1 npm run build` 驗證根路徑。前端建置不等同線上函式驗收。
- 正式發布前先確認 Git 歷史存取、舊部署及共用裝置風險。切換網站來源不會帶入原有手帳。

### RC.1 驗收

以虛構資料測試。兩個時區各通過相同的 213 項測試，Skill Validator 13 項通過。TypeScript 與雙平台前端建置通過。隔離 Chrome 驗證 320、390、768、1024、1440 px、鍵盤、觸控模擬、日期切換、移轉、衝突及復原。語音用模擬介面。尚未驗證 Safari、Firefox、VoiceOver、實體裝置或真實雲端服務。

```sh
for zone in Asia/Taipei America/Los_Angeles; do
  TZ="$zone" node --experimental-strip-types --test tests/daily-growth/*.test.ts tests/transition-insights/*.test.ts || exit 1
done
node skills/transition-insights/scripts/validate-skill.mjs
```
