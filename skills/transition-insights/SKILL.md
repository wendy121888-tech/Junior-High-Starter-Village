---
name: transition-insights
description: >-
  國中新生村（Junior High Starter Village）的「國一新生轉銜調查與教育理論整合」Skill。
  當需要整理個人轉銜訊號並參考五大能力維度（time、comprehension、homework、resilience、social）、
  依據教育理論分析國一新生適應困難與行動紀錄，或為文字輸入、圖片情境、語音樹洞、微進步雷達圖與溫暖週報提供
  確定性優先且具安全邊界的個人化成長建議時使用。不適用於正式心理衡鑑、醫療診斷或未去識別化個資處理。
license: MIT
compatibility: >-
  Designed for Junior-High-Starter-Village (React/TypeScript + Vercel Serverless / GitHub Pages static fallback).
  Requires zero extra npm packages for deterministic rules and validation.
metadata:
  zh-name: 國一新生轉銜調查與教育理論整合
  domain: junior-high-transition-support
  version: "0.3.3-phase4a2"
  status: bibliographic_and_abstract_verified_no_full_text
---

# Transition Insights（國一新生轉銜調查與教育理論整合）

本 Skill 採用 **確定性分析優先、AI 語氣增強僅供本機模擬** 的雙層設計，協助「國中新生村」將轉銜調查研究脈絡與教育理論轉化為可執行、安全且不具比較壓力的支持回饋。

> **漸進式揭露（Progressive Disclosure）**：詳細的 Schema、教育理論與規則皆存放於 `references/` 與 `assets/`，執行時按需讀取，不將所有內容堆疊於主檔。

---

## 1. 觸發條件與不適用情境

### 應觸發（When to Use）
- 學生於「我今天的一小步」、談心室或課業情境中表達適應困難、考試焦慮、作息與睡眠不足、拖延、親子期待壓力、師生或同儕互動困擾。
- 需要結合「微進步雷達圖」五維度（`time`、`comprehension`、`homework`、`resilience`、`social`）、任務與日誌紀錄，產出符合教育理論的個人化分析與下一步微行動。
- 需要將 `vision-scene-decoder` 圖片解析結果（課表、考卷、聯絡簿）或語音樹洞／呼吸引導脈絡轉化為轉銜支持建議，或餵送摘要給 `WeeklyReport`（溫暖週報）。
- 需要在缺乏公開研究授權、缺乏個人紀錄或無 Gemini API Key 時，提供誠實、可降級的支持回應。

### 不適用情境（When NOT to Use）
- **正式心理衡鑑、臨床評估或醫療診斷**：本系統僅為學習生活反思輔助，禁止產出任何診斷結論。
- **成績排名與同儕比較**：禁止將學生與班級平均或他人比較。
- **需要處理或公開原始 Excel、逐筆回覆或學生個資**：禁止上傳原始工作簿或儲存個人識別資訊。
- **純介面排版或樣式調整**：交由小組規範 Skill（如 `radar-report-ux`）處理，本 Skill 不修改他人檔案。

---

## 2. 安全優先前置檢查（最高優先級）

在執行任何適應分析或理論匹配**之前**，必須先檢查 `studentInput` 與相關日誌是否出現**校園安全或心理危機訊號**：
- 疑似校園霸凌、肢體或言語傷害、威脅勒索
- 疑似性騷擾或身體界線侵害
- 疑似自傷、自殺意念或嚴重絕望求助
- 其他即時人身安全風險

**強制處理規則**：
1. 立即將 `analysisMode` 設為 `"safety_escalation"`、`safetyAlert.triggered = true`。
2. **優先且明確引導學生向可信任的成人（家長／監護人、導師、學校輔導室／輔導老師）或專業求助專線求助**。
3. **禁止**以「做一個微任務」、「集點加分」或「自己深呼吸就好」作為唯一或主要處理方式。
4. 此規則優先於所有一般理論匹配與跨 Skill 輸出。

---

## 3. 研究資料使用限制

- 公開版以教育文獻與個人情境提供支持。研究資料授權仍為 `restricted_local_dev_only`，公開版的研究資料狀態固定為 `missing`。
- 公開版不接受本地研究原始檔、題文、逐筆作答或群體統計。學生端與家長端引用均禁止，亦禁止將受限資料傳給 AI、寫入 API 回應或日誌。
- 遊戲化雷達分數用於個人反思。群體研究資料不得換算為個人分數，亦不得用來比較、診斷或證明能力提升。
- 跨 Skill 僅傳遞必要的去識別化摘要。禁止保留真實姓名、學號、聯絡資訊及危機陳述原文於公開分享內容。
- [公開版檔案白名單](public-files.json) 供發布前與 validator 檢查。案例均為虛構情境。

---

## 4. 學生適應困難辨識流程（確定性優先）

沿用現有五大能力維度：`time`、`comprehension`、`homework`、`resilience`、`social`。

1. **計算確定性現況**（無需呼叫 AI）：
   - 讀取 `radarScores`、`baselineScores`、`tasks`、`logs` 與 `crossSkillSignals`。
   - 識別待支持維度（`focusDimensions`）與近期有行動之維度（`activeDimensions`），資料空白時標記 `no_personal_logs`。
2. **嚴格證據邊界**：
   - **禁止**將低分視為心理疾病、人格缺陷或能力不足。
   - **禁止**將勾選任務獲得的點數宣稱為「已證實的能力提升」。
   - **禁止**將單次 2 分鐘呼吸練習宣稱為「情緒韌性已實質提升」；應描述為「剛完成一次照顧自己的減壓練習」。

---

## 5. 教育理論匹配規則

按需讀取 [references/educational-theories.json](references/educational-theories.json) 與 [references/bibliography.md](references/bibliography.md)。理論僅作**設計與支持策略對應，不得視為已驗證因果關係**。

| 層級 | 理論 ID | 支持情境 |
| :--- | :--- | :--- |
| **核心研究主軸** | `school_transition_stage_env_fit` | 科目變多變難、頻繁考試、早起睡眠作息負荷、成績排名與師長／家長期待壓力 |
| **核心介入理論** | `growth_mindset` | 固定化自我歸因（『我好笨』）、考砸挫折調適、看見面對困難的策略改變 |
| **核心介入理論** | `self_efficacy` | 無力感、無紀錄冷啟動、從真實行動證據重建小步驟信心 |
| **核心介入理論** | `self_regulated_learning` | 作業與考試擠壓睡眠、手機拖延、時間管理與讀書計畫工具需求；排程必考量休息與睡眠負荷 |
| **輔助支持策略** | `scaffolding` | 課業卡關時的分段學習、明確複習重點、筆記／解題方法拆解 |
| **輔助支持策略** | `social_emotional_learning` | 「先理解感受再建議」、自主選擇表達模態、師生／同儕互動開口句、鼓勵而非比較之親子溝通 |

---

六項理論引用七筆來源。Eccles、Bandura、Durlak 為 `abstract_reviewed`，Dweck／Leggett、Zimmerman、Wood／Bruner／Ross 為 `bibliographic_metadata_verified`，CASEL 為 `official_web_page_reviewed`。七筆 `fullTextReviewed` 均為 `false`。

知識庫定義十個正式分析規則，其中 `rule-safety-crisis-override` 優先攔截危機情境。其他九個規則是專題設計轉譯。理論以 `citationIds` 連結來源。規則的 `sampleCaseIds` 對應案例的 `expectedTriggeredRules`，案例另記錄預期理論、行為斷言及禁止輸出。

## 6. Web App 輸入、回饋與資料生命週期

[輸出契約](assets/output-contract.schema.json)描述核心分析。純 TypeScript 引擎接收結構化情境，回傳互斥的分析或安全分支與正式規則紀錄。Web App 透過轉接模組提供適應導航、談心回饋、學生週報及單次親師分享。整合細節見[整合驗收](tests/integration-readiness.md)。

1. **確定性優先**：正式規則、安全結果、授權與行動證據由本地程式掌控。語氣增強僅供本機模擬，公開建置採確定性回饋。保留 Gemini 串接程式，公開付費 API 在讀取學生內容或初始化模型之前回傳停用狀態。重新啟用須先通過身分驗證、持久限流、費用配額及資料最小化審查。
2. **多模態確認**：語音轉寫使用瀏覽器功能，音訊可能由瀏覽器服務處理。轉寫先進入可編輯草稿。選圖僅本機預覽，另外確認才開始本機模擬。辨識摘要須由學生確認，待確認的安全線索仍須優先分流。
3. **週報證據**：僅納入學生確認完成且具有有效本地日期的自訂行動與目前有效的新生清單勾選。取消勾選會移除目前有效的證據。舊紀錄保留原狀。
4. **親師分享**：預設未授權。明確授權單一主題後方可複製。證據、日期或情境變更使舊授權失效。已複製或傳出的文字無法收回。
5. **資料缺漏與儲存**：缺少資料時保留基本支持，瀏覽器阻擋儲存時提示本次變更可能隨頁面關閉遺失。

---

## 7. 驗證與測試方式

- 格式與知識庫一致性檢查：`node skills/transition-insights/scripts/validate-skill.mjs`
- 模擬案例集（10 組去識別化情境）：[examples/sample-cases.json](examples/sample-cases.json)
- Web App 整合測試規格：[tests/integration-test-plan.md](tests/integration-test-plan.md)
