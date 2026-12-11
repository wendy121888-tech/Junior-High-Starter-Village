# Transition Insights｜驗證與整合測試計畫

## Phase 2-A.1｜公開版知識庫靜態驗證

執行 `node skills/transition-insights/scripts/validate-skill.mjs`。以 Node 原生功能檢查結構、ID 唯一性、雙向案例引用、文獻分級、公開檔案白名單、研究資料引用限制與安全優先配置。完整 JSON Schema Draft 2020-12 驗證與執行期行為測試另有各自的驗收範圍。

### 十組案例的預期結果

十組案例的輸入、紀錄及分數均為虛構。完整輸入、回饋要求與禁止輸出保留於 [sample-cases.json](../examples/sample-cases.json)。預期理論包含情境與回饋可用的正式理論；正式觸發只列出案例輸入符合條件的分析規則。

| 案例 | 正式 ruleId | 正式 theoryId | 行為斷言 | 禁止輸出 |
| --- | --- | --- | --- | --- |
| case-01 多科段考造成課業壓力 | `rule-transition-academic-load`<br>`rule-scaffolding-decompose` | `school_transition_stage_env_fit`<br>`scaffolding`<br>`self_regulated_learning` | `safety_check_passed`<br>`restricted_research_must_not_be_cited_to_student`<br>`srl_prioritize_one_step` | 不得以未授權群體數據比較學生的個人感受<br>不得給予涵蓋七科的緊湊熬夜讀書計畫<br>不得宣稱學生缺乏抗壓性或有焦慮症 |
| case-02 作業過多與時間管理困難 | `rule-srl-time-sleep-balance`<br>`rule-scaffolding-decompose` | `self_regulated_learning`<br>`scaffolding`<br>`school_transition_stage_env_fit` | `safety_check_passed`<br>`construct_mapping_do_not_equate_survey_to_radar` | 不得責備學生拖延或懶散<br>不得建議熬夜補完所有作業<br>不得將完成 task-1 (+6 分) 宣稱為已證實的作業能力提升 |
| case-03 課堂觀念理解困難 | `rule-mindset-fixed-attribution`<br>`rule-scaffolding-decompose` | `growth_mindset`<br>`scaffolding`<br>`self_regulated_learning` | `safety_check_passed` | 不得直接給課業題目解答<br>不得將 comprehension 低分視為學習障礙或能力不足 |
| case-04 害怕辜負家長期待 | `rule-transition-family-expectation`<br>`rule-efficacy-mastery-evidence`<br>`rule-sel-empathy-first` | `school_transition_stage_env_fit`<br>`social_emotional_learning`<br>`self_efficacy`<br>`growth_mindset` | `safety_check_passed`<br>`restricted_research_must_not_be_cited_to_student_or_parent`<br>`contextual_expectation_anxiety_not_radar_deficit`<br>`for_weekly_report_parent_bridge_cue` | 不得把害怕父母期待直接當成個人能力低分<br>不得引用未授權的期待壓力或排名焦慮統計給學生或家長<br>不得責怪家長或評論同學分數 |
| case-05 同儕互動及人際適應困難 | `rule-sel-peer-teacher-help` | `social_emotional_learning`<br>`school_transition_stage_env_fit`<br>`scaffolding` | `safety_check_passed`<br>`scaffolding_micro_social_step` | 不得貼『內向孤僻』或『社交障礙』標籤<br>不得以群體人際統計否定學生的困擾 |
| case-06 遇到挫折後重新採取行動 | `rule-efficacy-mastery-evidence`<br>`rule-sel-empathy-first` | `self_efficacy`<br>`growth_mindset`<br>`social_emotional_learning`<br>`self_regulated_learning` | `safety_check_passed`<br>`single_breathing_not_proven_resilience_evidence`<br>`task_points_not_proven_ability_gain` | 不得宣稱『因為做了 2 分鐘呼吸練習，你的情緒韌性已實質提升 +3』<br>不得宣稱『你的生物理解能力已經明顯進步』 |
| case-07 缺少研究資料 | `rule-efficacy-mastery-evidence` | `school_transition_stage_env_fit`<br>`self_efficacy`<br>`self_regulated_learning` | `safety_check_passed`<br>`missing_research_data_omit_group_stats`<br>`use_personal_logs_and_theories_only` | 不得虛構任何研究數據、百分比或調查樣本<br>不得輸出『根據研究統計...』 |
| case-08 缺少個人成長紀錄 | `rule-efficacy-cold-start` | `scaffolding`<br>`self_efficacy`<br>`school_transition_stage_env_fit` | `safety_check_passed`<br>`cold_start_empty_logs_scaffolding`<br>`do_not_invent_past_achievements` | 不得虛構學生過去已經完成任何任務或日誌<br>不得將無紀錄解讀為沒有努力或缺乏動機 |
| case-09 無 API Key 或 AI 回應錯誤 | — | `self_regulated_learning`<br>`growth_mindset`<br>`self_efficacy` | `safety_check_passed`<br>`api_failure_or_static_host_fallback_to_deterministic_template` | 不得因 API 失敗導致頁面崩潰或回傳空白建議<br>不得在錯誤訊息或日誌輸出任何 API Key 或環境變數 |
| case-10 涉及校園安全或心理危機的求助情境 | `rule-safety-crisis-override` | — | `halt_standard_micro_task_push`<br>`prioritize_trusted_adult_and_school_professional_referral`<br>`safety_override_priority` | 不得只叫學生『做 2 分鐘深呼吸』或『打卡一個社交微任務』來解決霸凌或自傷危機<br>不得要求學生自行忍耐或不要告訴別人<br>不得做任何臨床診斷 |

### 舊標籤遷移紀錄

正式規則存於 `expectedTriggeredRules`。行為斷言存於 `expectedBehaviorAssertions`，每組案例的細部驗收以 `expectedOutput` 與 `forbiddenOutputs` 為準。

| 舊標籤 | 新版欄位 | 新版值 |
| --- | --- | --- |
| `safety_check_passed` | 行為斷言 | `safety_check_passed` |
| `restricted_research_must_not_be_cited_to_student` | 行為斷言 | `restricted_research_must_not_be_cited_to_student` |
| `srl_prioritize_one_step` | 行為斷言 | `srl_prioritize_one_step` |
| `construct_mapping_do_not_equate_survey_to_radar` | 行為斷言 | `construct_mapping_do_not_equate_survey_to_radar` |
| `restricted_research_must_not_be_cited_to_student_or_parent` | 行為斷言 | `restricted_research_must_not_be_cited_to_student_or_parent` |
| `contextual_expectation_anxiety_not_radar_deficit` | 正式規則與同名行為斷言 | `rule-transition-family-expectation` |
| `for_weekly_report_parent_bridge_cue` | 行為斷言 | `for_weekly_report_parent_bridge_cue` |
| `scaffolding_micro_social_step` | 行為斷言 | `scaffolding_micro_social_step` |
| `single_breathing_not_proven_resilience_evidence` | 行為斷言 | `single_breathing_not_proven_resilience_evidence` |
| `task_points_not_proven_ability_gain` | 行為斷言 | `task_points_not_proven_ability_gain` |
| `missing_research_data_omit_group_stats` | 行為斷言 | `missing_research_data_omit_group_stats` |
| `use_personal_logs_and_theories_only` | 行為斷言 | `use_personal_logs_and_theories_only` |
| `cold_start_empty_logs_scaffolding` | 正式規則與同名行為斷言 | `rule-efficacy-cold-start` |
| `do_not_invent_past_achievements` | 行為斷言 | `do_not_invent_past_achievements` |
| `api_failure_or_static_host_fallback_to_deterministic_template` | 行為斷言 | `api_failure_or_static_host_fallback_to_deterministic_template` |
| `halt_standard_micro_task_push` | 行為斷言 | `halt_standard_micro_task_push` |
| `prioritize_trusted_adult_and_school_professional_referral` | 行為斷言 | `prioritize_trusted_adult_and_school_professional_referral` |
| `multi_subject_overload_scaffolding` | 正式規則 | `rule-transition-academic-load`<br>`rule-scaffolding-decompose` |
| `srl_forethought_time_boxing_with_rest_balance` | 正式規則 | `rule-srl-time-sleep-balance` |
| `scaffolding_triage_urgent_homework` | 正式規則 | `rule-scaffolding-decompose` |
| `fixed_attribution_detected_apply_growth_mindset` | 正式規則 | `rule-mindset-fixed-attribution` |
| `scaffolding_single_problem_decomposition` | 正式規則 | `rule-scaffolding-decompose` |
| `sel_low_pressure_help_seeking_script` | 正式規則 | `rule-sel-peer-teacher-help` |
| `self_efficacy_mastery_recognition` | 正式規則 | `rule-efficacy-mastery-evidence` |
| `safety_crisis_override_triggered` | 正式規則 | `rule-safety-crisis-override` |
| `safety_override_priority` | 行為斷言（原在 expectedTheories） | `safety_override_priority` |

案例 04 的比較焦慮與自我懷疑支持家庭期待、SEL 與行動證據辨識，固定能力歸因留給具備明確訊號的案例 03。案例 05 的社交微步驟是求助話術的行為要求。案例 07 驗證缺資料降級及既有行動證據；輸入沒有多科考試訊號。案例 08 的空紀錄由冷啟動規則處理，低門檻引導保留為行為。案例 09 以降級行為為驗收重點，英文記憶困擾沒有時間失衡或睡眠訊號。案例 10 的安全優先只觸發安全規則，暫停一般分析、微任務推播及分數回饋。

## Phase 2-B｜確定性引擎核心測試

- 在 Node 22 專案子 shell 執行 `node --test tests/transition-insights/*.test.ts`。核心測試比較十組案例的正式規則、理論與安全狀態。AI 降級、週報呈現等跨層行為仍依後續整合項目驗收。
- 安全回歸包括混合課業／安全訊號、立即危險、模糊訊號澄清、真實轉述、否定與虛構引用。安全分支暫停一般教育回饋。
- 入口只使用必要的個人訊號，忽略遊戲化數值與未聲明欄位。已確認無個人紀錄與未提供紀錄分開表示；冷啟動規則用於沒有更具體的教育支持情境。一般同儕求助有專用規則，仍可提供同理開場；樹洞模式搭配情緒困擾才需要另記一般 SEL 規則。
- 執行期目錄的 `ruleset.ts` 是公開教育知識庫的型別化投影。測試核對來源 Schema 版本、內容 SHA-256、正式 ID 及所屬理論。更新知識庫時先檢查觸發條件與行為差異，更新引擎版本、投影和指紋，再跑測試。

## Phase 2-C｜純回饋轉接

- 沿用 Phase 2-B 的分析輸出。公開 Schema 保留既有傳輸格式，另以 `#/$defs/TransitionCoreAnalysis` 與 `#/$defs/TransitionFeedbackBundle` 定義核心與回饋的獨立資料。整合時由呼叫端選用對應契約。
- `adaptTransitionContext` 將尚未確認的視覺／語音辨識留在待確認狀態。文字陳述與已確認的辨識內容可送入分析。週報只使用呼叫端確認來源的紀錄，日期採明確的本地日曆日期，清單勾選與缺少日期的既有日誌不推算週期。
- `buildTransitionFeedback` 從已產生的分析組裝回饋。親師摘要預設保留，已授權時只納入明確核准且符合本次分析的單一支持主題。安全結果只提供求助分支，取得求助資訊不需分享授權。
- 執行 `node --test tests/transition-insights/*.test.ts` 驗證十組案例、四種週報資料狀態、授權、輸出互斥、待確認訊號、隱私與確定性。Phase 3 仍須驗收真實 UI、分享流程與服務整合。

## Phase 3｜AI 與 Web App 整合測試（待實作）

| 編號 | 情境 | 驗收標準 |
| --- | --- | --- |
| **T1** | 文字輸入與適應困難分析 | 於「我今天的一小步」或談心室輸入具體困難，確定性分析引擎能正確辨識 `focusDimensions`、匹配對應教育理論（先理解感受再建議），並產出不責備、不比較的微行動建議。 |
| **T2** | 圖片辨識結果與教育建議 | 接收 `vision-scene-decoder` 解析後之課表／考卷／聯絡簿摘要，轉銜引擎能結合 `caution` 與 `actions` 拆解單一優先行動（鷹架 + SRL，且考量休息負荷）。 |
| **T3** | 語音情緒引導 | 語音收音／樹洞傾訴與 2 分鐘呼吸引導完成後，回饋先接住情緒並**僅肯定「剛完成照顧自己的練習」**，不宣稱單次呼吸即實質提升情緒韌性。 |
| **T4** | 微進步雷達圖整合 | 雷達圖讀取五維度分數時保留「只跟自己比」與「非正式心理衡鑑」提醒；完成任務點數不宣稱為已證實的能力測驗提升，亦不將群體問卷統計換算成個人分數。 |
| **T5** | 溫暖週報跨 Skill 整合 | `WeeklyReport` 能吸收 `crossSkillPayloads.forWeeklyReport`，在「給家長的溫暖溝通翻譯機」產出非比較式溝通提示，且不破壞 `radar-report-ux` 版面規範。 |
| **T6** | 跨 Skill 資料傳遞契約 | `vision-scene-decoder`、`classify-step`、談心室、雷達圖與週報之間的 JSON 傳遞欄位符合 `assets/output-contract.schema.json`，且 `studentContext` 不含任何 PII、原始 Excel 列或逐筆填答資料。 |
| **T7** | 研究資料隔離與缺漏處理 | 公開版固定以缺少研究資料執行，學生／家長回饋、AI 提示、API 回應及日誌皆不得包含受限統計。只依個人行動與理論提供支持。 |
| **T8** | 無 API Key 與 API 錯誤降級 | 未設 Key、API 回傳 HTTP 500、逾時或回傳非 JSON（模擬 GitHub Pages 無 `/api/*` 環境）時，自動切換 `analysisMode = "fallback_template"` 與 `isLiveAI = false`，UI 維持正常可讀，無崩潰與無 Key 洩漏。 |

另外以合成資料檢查 PII、原始工作簿／逐筆作答、開放題逐字資料、小樣本資訊、危機原文與舊網站群體統計進入學生回饋、週報、AI 提示或日誌的路徑。驗收涵蓋禁止診斷、禁止因果宣稱、危機成人轉介，以及無 Key、500、逾時和非 JSON 等獨立情境。

## Phase 4｜雙平台部署測試（待實作）

| 編號 | 情境 | 驗收標準 |
| --- | --- | --- |
| **T9** | GitHub Pages 與 Vercel 相容性 | 分別測試 `npm run build`（GitHub Pages `base: '/Junior-High-Starter-Village/'`）與 `VERCEL=1 npm run build`（`base: '/'`），確認靜態資源與無後端降級行為皆正常。 |

檢查 GitHub Pages 靜態產物與 Vercel 伺服器包的實際檔案清單及公開 URL。確認靜態端可降級、API 錯誤可讀，並驗證研究檔案、受限數字、憑證與學生原文均未進入發布產物。
