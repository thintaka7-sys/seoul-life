# QA_REPORT.md

## 重大度の基準
- Critical：起動しない、セーブデータが消える、先に進めなくなる
- High：主要な機能が使えない、学習内容（正誤判定など）が間違っている
- Medium：不便だが回避できる
- Low：見た目の小さな崩れ、表記の揺れ

## 状態の流れ
未対応（Antigravityが記入） → 修正済み（再検証待ち）（Claude Codeが変更） → 再検証OK（Antigravityが変更）

## 検証記録
| 日付 | Phase | ブラウザ | 画面幅 | 結果 |
|---|---|---|---|---|
| 2026-11-18 | Phase 0 | Chrome 157 | 375px / 768px / 1280px | 合格（要実機確認あり） |
| 2026-11-20 | Phase 1.5 | Chrome 157（公開URL） | 375px / 768px / 1280px | 合格（Critical/Highなし、Low 1件、要実機確認あり） |
| 2026-11-20 | Phase 2 | Chrome 157（公開URL） | 375px / 768px / 1280px | 合格（Critical/Highなし、BUG-001再検証OK、一部未検証・要実機確認あり） |
| 2026-11-21 | Phase 2.5 | Chrome 157（公開URL） | 375px / 768px / 1280px | 合格（Critical/Highなし、Low 1件、一部未検証・要実機確認あり） |
| 2026-11-21 | Phase 2.5（再検証） | Chrome 157（公開URL） | 320px / 360px / 375px / 390px / 1280px | 合格（BUG-006〜009 すべて再検証OK、基本の流れOK） |
| 2026-11-22 | Phase 2.6（Antigravity が検証） | Chrome 157（公開URL・ko-KR音声あり） | 375px / 768px / 1280px | 合格（不具合なし。実際の音の聞こえ方は要実機確認） |
| 2026-11-22 | BUG-010 再修正（Antigravity 再検証） | Chrome 157（公開URL） | 375px / 1280px | 合格（BUG-010 再検証OK、基本の流れOK） |
| 2026-11-22 | Phase 2.6（Claude Code が実施） | Edge 158 ヘッドレス（公開URL、966f1b3） | 320px / 375px / 768px / 1280px | 合格（不具合なし。実際の音の聞こえ方は要実機確認） |
| 2026-11-24 | Phase 3（Antigravity が検証） | Chrome 157（公開URL、2580533） | 375px / 768px / 1280px | 合格（不具合なし。BGM・効果音・マイク実発話・実機タッチ操作は要実機確認） |
| 2026-11-26 | Phase 4（Antigravity が検証） | Chrome 157（公開URL、a0f9c2f） | 375px / 768px / 1280px | 合格（不具合なし。ホーム画面追加・実デプロイ更新バナー・実機ファイル共有・マイク後の静音挙動は要実機確認） |
| 2026-11-30 | Phase 4 完了（人間が承認。記入：Claude Code） | iPhone Safari（公開URL、fc63098。人間が確認） | iPhone | 承認（検証のあとの直しを人間が iPhone で確認。下の「Phase 4 完了の記録」） |
| 2026-12-11 | Phase 5（Antigravity が検証） | Edge 158.0.4370.61 ヘッドレス（公開URL、ea3c6d7 / d03214f） | 320px / 375px / 768px / 1280px | 一部要修正・未検証あり（Medium 1件・Low 1件、CDP切断による未検証 A5件・B1件、要実機確認あり） |
| 2026-12-11 | Phase 5（Antigravity が検証・追記） | Edge 158.0.4370.61 ヘッドレス（公開URL、ea3c6d7 / d03214f） | 320px / 375px / 768px / 1280px | 一部要修正（B1〜B13 全件検証完了・A13 全10章通し 1334/1334 OK。Medium 1件〔BUG-011〕・Low 2件〔BUG-012・BUG-013〕、要実機確認あり） |
| 2026-12-11 | Phase 5 再検証（Antigravity） | Edge 158.0.4370.61 ヘッドレス（公開URL、7e411e8・新規プロフィール） | 320px / 375px / 768px / 1280px | 合格（R1〜R5 すべて合格。BUG-011〜013 すべて再検証OK・改善提案2件確認OK・新規不具合なし） |
| 2026-12-12 | Phase 5 完了（人間が承認。記入：Claude Code） | Edge 158 ヘッドレス（公開URL、7e411e8。Antigravity の再検証）・iPhone Safari（公開URL、7e411e8。人間が確認） | 320px / 375px / 768px / 1280px・iPhone | 承認（Critical・High なし。BUG-011〜013 再検証OK。検証のあとの直しを人間が iPhone で確認。下の「Phase 5 完了の記録」） |
| 2026-12-15 | Phase 6（Antigravity が検証） | Edge 159.0.4402.55 ヘッドレス（公開URL、aa0565e） | 320px / 375px / 768px / 1280px | 一部要修正（B1〜B10 全件合格・A16 全10章通し 1850/1850 OK・(A) 14/16 合格。Medium 1件〔BUG-015：BGM二重再生〕・Low 2件〔BUG-016・BUG-017：e2eスクリプト〕、Critical/High なし、要実機確認あり） |
| 2026-12-16 | Phase 6 再検証（Antigravity） | Edge 159.0.4402.55 ヘッドレス（公開URL、3916430・新規プロフィール） | 375px / 768px / 1280px | 合格（R1〜R4 すべて合格。BUG-015〜017 すべて再検証OK・R2 chapters 301/301・phase4 196/196・R4 A16 1934/1934 OK・新規不具合なし） |
| 2026-12-16 | Phase 6 完了（人間が承認。記入：Claude Code） | Edge 159 ヘッドレス（公開URL、3916430。Antigravity の再検証） | 375px / 768px / 1280px | 承認（Critical・High なし。BUG-015〜017 再検証OK。下の「Phase 6 完了の記録」） |
| 2026-12-26 | Phase 8（Antigravity が検証） | Edge 159.0.4402.78 ヘッドレス（公開URL、bc86c70・新規プロフィール） | 320px / 375px / 768px / 1280px | 合格（(A) 17/17 合格・(B) B1〜B11 全件合格・A17 全15章通し 3200/3200 OK。不具合なし、要実機確認あり） |
| 2026-12-27 | Phase 8 完了（人間が承認。記入：Claude Code） | Edge 159 ヘッドレス（公開URL、bc86c70。Antigravity の検証）・iPhone Safari（公開URL、4a9f4dd。人間が確認） | 320px / 375px / 768px / 1280px・iPhone | 承認（Critical・High なし。検証は不具合なし。検証のあとに開発者が見つけた BUG-018 を直し、開発者が iPhone で再検証OK。下の「Phase 8 完了の記録」） |
| 2026-12-30 | Phase 9（Antigravity が検証） | Edge 159.0.4402.78 ヘッドレス・WebKit 2413（公開URL、a2c6e65・新規プロフィール） | 320px / 375px / 768px / 1280px | 一部要修正（(B) B1〜B10 全件合格・(A) 17/20 合格・A16 第16〜20章通し 1414/1414 OK・A18 WebKit 1004/1004 OK。ゲーム本体の不具合なし・Critical/High/Medium 0件、e2e スクリプトの Low 2件〔BUG-019・BUG-020〕、要実機確認あり） |
| 2026-12-30 | Phase 9 再検証（Antigravity） | Edge 159.0.4402.78 ヘッドレス（公開URL、297684b・新規プロフィール） | 320px / 375px / 1280px | 合格（R1〜R5 すべて1回で合格。BUG-019・BUG-020 ともに再検証OK、R1 phase3 124/124×2回・R2 356/356・R3 394/394・R4 4650/4650・R5 基本の流れ OK・新規不具合なし） |

## これまでの記録
- Phase 0〜6 のチェックリスト・不具合（BUG-001〜017。すべて再検証OK）・各 Phase の検証結果と再検証・完了の記録は、Phase 6 の完了のとき（2026-12-16）に、そのまま docs/archive/QA_REPORT_phase0-6.md に移した（Claude Code が移した。中身は変えていない。書き換えない）。
- Phase 8 の検証結果（Antigravity、2026-12-26）・検証のあとに見つかった不具合（BUG-018。再検証OK）・Phase 6 と Phase 8 の完了の記録は、Phase 8 の完了のとき（2026-12-27）に、このファイルの全文のまま docs/archive/QA_REPORT_phase8.md に移した（Claude Code が移した。中身は変えていない。書き換えない）。Phase 8 の検証の手順は docs/archive/QA_PHASE8.md。
- **次の不具合の番号は BUG-021**（Phase 9 の検証で BUG-019・020 を使った）。次の検証の結果は、このファイルのいちばん後ろに足す。

## 要実機確認
- BUG-010：iPhone（Safari）で「ゆっくり」が遅くなるか。遅くならない場合は、知らせが出て「2回くり返す」で2回聞こえるか。設定の「読み上げの確認」で出る時間
- BUG-010（再修正）：iPhone（Safari）の設定の「読み上げの確認」で出る倍率と選ばれる速さ、その速さ（0.35・0.2 など）での音の自然さ、短い単語（불・풀・뿔 など）の「ゆっくり」が聞き取りやすくなったか
- Phase 2.6：聞き分けの15組を、スマホの実際の読み上げで聞き分けられるか（組ごとに「試しに聞く」で確認。1音節の単語が短く切れないか、「ゆっくり」が聞き取りやすいか）
- Phase 2.6：答えた後の見せ方（並べ表示・✓✗ の色・違う文字の印）の実機での見え方と、聞き比べのボタンの実際の音
- スマホ実機（iPhone / Safari、Android / Chrome）での数字入力問題（`inputMode="decimal"`）の数字キーボード表示と入力操作
- スマホ実機（iPhone / Safari、Android / Chrome）での実機タップ操作とレイアウト確認
- 画面上下（ノッチやホームバー）とのボタン重複がないか（実機表示時）
- iPhone（Safari）と Android（Chrome）での公開URL表示およびタッチ操作
- 効果音（正解・不正解・経験値・ファンファーレ）と読み上げ音声の再生（スマホの初回タップ後、およびマナーモード時の挙動）
- 効果音（正解・不正解・経験値・ファンファーレ）と韓国語読み上げ音声（小テスト・リスニング含む）の実際のスピーカー再生（スマホの初回タップ後、およびマナーモード時の挙動）
- 話して答える：実際のマイク許可／拒否時のブラウザ挙動と発話認識（iPhoneはSafariとホーム画面起動の両方）
- 音声認識非対応ブラウザ（Firefox 等）でマイクボタンと「話す」タブが表示されないこと
- 入力欄（「書いて答える」＋端末キーボード／ゲーム内キーボード）がキーボードに隠れないか
- 画面の上下（ノッチやホームバー）にボタンが重ならないか

## 改善提案
- 現状の会話画面（`ConversationPage`）ではフッターに「会話を終える」ボタンのみが存在し、施設画面へ戻ってから「マップへ戻る」を押す2段階遷移となっています。必要に応じて「マップへ戻る」へのショートカット等があると移動がスムーズになる可能性があります（Phase 1以降のUI設計時に検討）。
- 現状の会話画面ではフッター・遷移経路の簡略化余地がある（Phase 1以降のUI設計時に適宜検討）。

---

## Phase 8 完了の記録（2026-12-27、Claude Code が記入）

- 人間が 2026-12-27 に Phase 8「第2部の前半（第11〜15章）」を承認した。Phase 8 で入れたもの：第11〜15章（服屋・大きなカフェ・病院・雪の公園・ソウル駅と KTX）、新しい図の種類（分かれ道の図・変化の段階の図）と第1部の文法カードに足した図、第2部の基礎ドリル・家具11点・コラム。
- 完了条件（GAME_SPEC 12章）：第15章までを通して遊べることは `playthrough.mjs --from 1 --width both`（第1〜15章・71イベント、3200件）が Claude Code の手元・Antigravity の検証（A17）・完了のときの手元で通ったことで確かめた。教材はすべて reviewed: true（`npm run content:status -- --strict` で773件すべて確認済み。区切り5 から単体テストでも確かめている）。
- Antigravity の検証（2026-12-26。手順は QA_PHASE8.md（今は docs/archive/）、公開URL bc86c70。結果の全文は docs/archive/QA_REPORT_phase8.md）：合格。(A) 17/17・(B) B1〜B11 すべて合格、不具合なし。改善提案2つ（手順書の「変化の段階の図」の並びの書き方、e2e note の1回目の途中終了）は、docs/HANDOFF.md の先送りの課題に書いた。
- 検証のあとの直し（859d821。開発者が iPhone で見つけたもの）：
  - BUG-018（Medium）：文法カードの題が iPhone の Safari で折れずにはみ出していた。韓国語のかたまりにだけ `lang="ko"` を付けるようにした。
  - 第12章の呼び出しベルの効果音（`buzzer`）：電気の「ビリビリ」に聞こえたので、音の部品から作り直した（不具合ではなく素材の選び直し。docs/SOUND_GUIDE.md）。
- 人間が iPhone で確かめたこと（iPhone 13・Safari、2026-12-26〜27）：
  - 第11〜15章の絵（場面の背景の切り替え：服屋・病院のロビー・雪の公園・ソウル駅・KTX の車内、新しい立ち絵：服屋の店員・大きなカフェの店員・医師・駅員）とストーリーの流れ。問題なし。
  - 第11〜15章の家具の置き場所のタッチ操作。問題なし。
  - 新しい会話の「話す」で答える。問題なし。
  - 検証のあとの直し（公開URL 4a9f4dd）：第14・15章の文法カードの題が折り返し、説明・図・例文も枠の中に収まった（BUG-018 の再検証OK）。第12章のベルの音も問題なし。
- 要実機確認のうち、この記録の時点で確かめていないもの（前の Phase からの残り）：
  - 「話す」で答える：第5章のタメ口の会話・第10章の自由会話・注文を話して答えるとき。
  - iPhone で、曲を素早く切り替えたときの音の聞こえ方（BUG-015 の直しのあと）。
  - 「動きを減らす」がオンの端末での演出の初期値、音声認識のないブラウザ（Firefox など）でマイクと「話す」が出ないこと、iPhone でホーム画面に追加したアプリとして起動したときの新しい版の切り替え。
- 幅320 で、札を重ねた絵の図の札が重なる件（6件。e2e figures を幅320 で流して見つけた）は、開発者の判断でそのままにした（docs/HANDOFF.md の先送りの課題）。

---

## Phase 9 検証結果（2026-12-30、Antigravity）

### 1. 対象・検証環境・判定
- **対象**：`GAME_SPEC.md` 12章「Phase 9：第2部の後半（第16章〜第20章）」（5章の第16〜20章・2-3・4-7・4-9・4-11・6-1）、`docs/CONTENT_FORMAT.md` 冒頭の Phase 9 変更点・23-6（表の図）・27章（`eventOnly`）・31章（釜山）、`docs/HANDOFF.md` 2章（区切り0〜5）・5章、および `QA_PHASE9.md` の全項目（A1〜A20・B1〜B11）
- **日付**：2026-12-30
- **ブラウザ**：Microsoft Edge 159.0.4402.78（ヘッドレス、`HeadlessChrome/159.0.0.0 Edg/159.0.0.0`、Node.js v24.14.0。韓国語読み上げ音声 `Microsoft 선히 Online (Natural) - Korean (Korea)`・`Microsoft 인준 Online (Natural) - Korean (Korea)`・`Microsoft Hyunsu Multilingual Online (Natural) - Korean (Korea)` の 3 音声あり）、および A18 は `playwright-core` の WebKit（`webkit-2413`）。前回とは別の新規プロフィールで実施。
- **画面幅**：320px / 375px / 768px / 1280px
- **公開URLの版**（https://thintaka7-sys.github.io/seoul-life/）：
  - 設定画面いちばん下の版の番号：`版 2026-12-30・a2c6e65`（画面写真：`e2e-output/antigravity-phase9/B0-settings-375.png`）
  - タイトル画面の下に「開発版」の表示がないことも確認（画面写真：`e2e-output/antigravity-phase9/B0-title-375.png`）
  - GitHub `origin/main` 最新コミット：`a2c6e65`（`a2c6e65e0846435cc3bce1bce004d9919e9ce194`、設定画面の版の番号と一致）
  - 公開URLソース内の JS / CSS ファイル：`assets/index-Y0OqnV46.js`・`assets/index-Cr_zlWoI.css`
  - 検証完了時の再確認：`origin/main`（`a2c6e65`）・公開URLソース（`assets/index-Y0OqnV46.js`）ともに検証中の変更なし
- **演出・実行方針**：ゲームの「演出」設定は初期値（「ふつう」）のまま変更なし。コードは一切変更せず、(B) の自作スクリプトは `QA_PHASE9.md` 3章に従い 1項目1本（ワークスペース外の scratch に配置）、1操作 30秒・1項目 10分のタイムアウト・毎回新規プロフィールで実行。各 (B) 項目は `qa/phase9-saves/` のセーブデータを設定画面「ファイルから読み込む」から実際に読み込んで実施。A20（`playthrough.mjs --from 1 --width both`）はほかの e2e やブラウザと一切重ねず完全単独実行。
- **判定**：**一部要修正（ゲーム本体の不具合は 0件）**
  - Critical / High / Medium：**0件**
  - Low：**2件**（`BUG-019`・`BUG-020`、いずれも `scripts/e2e/` 側のテストスクリプト不具合。ゲーム本体は正常）
  - (A) 既存 e2e：**17/20 合格・3/20 要修正**（A4 `phase3.mjs` → `BUG-019`、A15 `playthrough --from 10 --to 10 --order reverse`・A20 `playthrough --from 1` → `BUG-020`。なお A16 第16〜20章通し `1414/1414 OK`・A14 `figures --all` `828/828 OK`・A18 `webkit` `1004/1004 OK`・A19 第16章逆順 `360/360 OK`・A17 第20章逆順 `394/394 OK`・A8 `screens` 1回目 `79/79 OK`）
  - (B) 個別の確かめ（B1〜B10）：**全10項目（B9-1〜B9-4 細分時は全13項目）合格**
  - B11（要実機確認）：人間が確認済みの項目を引用し、未確認の項目を「要実機確認（未確認）」として記録。止めた項目・未検証項目なし。

### 2. Claude Code の結果の引用（`docs/HANDOFF.md` 1章・2章より引用）
- `typecheck`・`lint`・`build`：エラーなし
- 単体テスト：81ファイル・1264件、すべて成功（2026-12-29、Phase 9 区切り5）
- `content:status --strict`：1002件すべて確認済み、未確認0件（2026-12-29。単語480・文法40・会話77・イベント98・おはなし74・読み物18・リスニング89・コラム20・基礎ドリル23・章末テスト20・家具55・絵本2・選択肢にしない組23・実績26）
- `pwa-update`：公開URLでは流せないため未実施（直前の Phase 8 完了時の手元実績：18/18 OK）
- 手元の e2e（区切り5・2026-12-29、1本ずつ）：すべて成功（`qa-saves` 117・`chapters` 301・`phase2` 91・`phase3` 124〔1回目 122/124→流し直しOK〕・`phase25` 253・`phase26` 108・`phase4` 196・`screens` 79・`silent-mode` 48・`old-saves` 25・`note` 133・`ux` 50・`howto` 44・`figures --all` 828・`playthrough --from 10 --to 10 --order reverse` 356・`playthrough --from 16` 1414・`playthrough --from 20 --to 20 --order reverse` 394・`webkit` 1004・`playthrough --from 16 --to 16 --order reverse` 360・`playthrough --from 1`〔単独〕4657）
- 承認前の訳の直し後（2026-12-30）：手元で `playthrough --from 20` 402・`--from 20 --to 20 --order reverse` 394・`qa-saves` 117、公開URL（`ca63637`）で `playthrough --from 20` 402・`howto --commit ca63637` 45、すべて成功

### 3. (A) 既存の e2e（公開URLに対して1本ずつ実施）
| # | スクリプト | 判定 | 結果・所要時間 | 流し直し・メモ |
|---|---|---|---|---|
| A1 | `qa-saves.mjs --dir qa/phase9-saves` | 合格 | `117/117 OK`（3分48秒、終了コード 0）、コンソール・通信エラーなし | なし（途中に「前に出した。1回目」印あり） |
| A2 | `chapters.mjs` | 合格 | `301/301 OK`（4分1秒、終了コード 0）、コンソール・通信エラーなし | なし |
| A3 | `phase2.mjs` | 合格 | `91/91 OK`（1分58秒、終了コード 0）、コンソール・通信エラーなし | なし |
| A4 | `phase3.mjs` | 要修正 | 1回目：`123/124 OK`（2分18秒、終了コード 1）／2回目：`122/124 OK`（2分14秒、終了コード 1）、コンソール・通信エラーなし | 1回流し直したが2回とも NG（**BUG-019**）。1回目 NG：`1280 形の問題に初めて正解した記録を付ける（出た20問）`（19件記録、`전` 欠け）。2回目 NG：`1280 形の問題：元の形（縮める前の形）を選ぶ・部品から形を選ぶ問題が出て、すべて正解できる`（`prompt:"전", answer:"저"`）および `1280 形の問題に初めて正解した記録を付ける（出た20問）`（両回とも「前に出した。1回目」印あり） |
| A5 | `phase25.mjs` | 合格 | `250/250 OK`（3分20秒、終了コード 0）、コンソール・通信エラーなし | なし |
| A6 | `phase26.mjs` | 合格 | `108/108 OK`（2分19秒、終了コード 0）、コンソール・通信エラーなし | なし（途中に「前に出した。1〜4回目」印あり） |
| A7 | `phase4.mjs` | 合格 | `196/196 OK`（4分14秒、終了コード 0）、コンソール・通信エラーなし | なし |
| A8 | `screens.mjs` | 合格 | `79/79 OK`（1分16秒、終了コード 0）、コンソール・通信エラーなし | なし（1回で合格。「部屋を飾る（家具）」での停止なし） |
| A9 | `silent-mode.mjs` | 合格 | `48/48 OK`（1分9秒、終了コード 0）、コンソール・通信エラーなし | なし（途中に「前に出した。1〜5回目」印あり） |
| A10 | `old-saves.mjs` | 合格 | `25/25 OK`（27秒、終了コード 0）、コンソール・通信エラーなし | なし |
| A11 | `note.mjs` | 合格 | `133/133 OK`（2分15秒、終了コード 0）、コンソール・通信エラーなし | なし（1回で合格。途中に「前に出した。1〜5回目」印あり） |
| A12 | `ux.mjs` | 合格 | `50/50 OK`（2分30秒、終了コード 0）、コンソール・通信エラーなし | なし |
| A13 | `howto.mjs --commit a2c6e65` | 合格 | `45/45 OK`（37秒、終了コード 0）、コンソール・通信エラーなし | なし（版の番号 `a2c6e65` 一致も OK） |
| A14 | `figures.mjs --all` | 合格 | `828/828 OK`（8分53秒、終了コード 0）、コンソール・通信エラーなし | なし（`--widths 320` は手順どおり付けず。全図の読みの行の折り返し OK。途中に「前に出した。1〜2回目」印あり） |
| A15 | `playthrough.mjs --from 10 --to 10 --order reverse --width both` | 要修正 | 1回目：`355/356 OK`（3分20秒、終了コード 1）／2回目：`355/356 OK`（3分13秒、終了コード 1）、コンソール・通信エラーなし | 1回流し直したが2回とも同一1件 NG（**BUG-020**）。両回とも冒頭に「（ページが勝手に見えない状態になったので、前に出した。1回目）」（1回目は2回目も）印あり、NG 行：`NG 375 event_037（第10章・自宅）：おはなしの効果音 call（audio/sfx/call.mp3）を鳴らす`。同スクリプト内 `375 event_043`・`1280 event_037/043` および A20 内 `375/1280 event_037` では `call.mp3` OK |
| A16 | `playthrough.mjs --from 16 --width both` | 合格 | `1414/1414 OK`（11分49秒、終了コード 0）、コンソール・通信エラーなし | なし（1回で合格。第16〜20章 27イベント・両幅完走。途中に「前に出した。1回目」印あり） |
| A17 | `playthrough.mjs --from 20 --to 20 --order reverse --width both` | 合格 | 1回目：`393/394 OK`（3分25秒、終了コード 1）／2回目：`394/394 OK`（3分23秒、終了コード 0）、コンソール・通信エラーなし | 1回流し直しで合格。1回目は冒頭の「（ページが勝手に見えない状態になったので、前に出した。1回目）」印のあと `NG 375 event_094（第20章・自宅）：おはなしの効果音 call（audio/sfx/call.mp3）を鳴らす` の1件のみ NG（`BUG-020` と同一事象）。2回目で全件 OK |
| A18 | `webkit.mjs` | 合格 | `1004/1004 OK`（5分58秒、終了コード 0）、コンソールエラーなし | なし（WebKit で全20章の「覚えよう」カードと3地区マップを幅320・375で全件確認 OK） |
| A19 | `playthrough.mjs --from 16 --to 16 --order reverse --width both` | 合格 | `360/360 OK`（3分18秒、終了コード 0）、コンソール・通信エラーなし | なし（途中に「前に出した。1〜2回目」印あり） |
| A20 | `playthrough.mjs --from 1 --width both`（完全単独実行） | 要修正 | 1回目：`4649/4650 OK`（38分29秒、終了コード 1）／2回目：`4649/4650 OK`（38分33秒、終了コード 1）、コンソール・通信エラーなし | 完全単独で1回流し直したが2回とも同一1件 NG（**BUG-020**）。両回とも冒頭に「（ページが勝手に見えない状態になったので、前に出した。1〜2回目）」印あり、NG 行：`NG 375 event_004（第1章・自宅）：おはなしの効果音 car_door（audio/sfx/car_door.mp3）を鳴らす`。全20章・98イベント・両幅完走し、同ラン内の `1280 event_004 car_door.mp3` および `375/1280` の `event_037`/`088`/`094` 等すべての効果音・小テスト翌日復習・施設・家具・実績・BGM二重再生チェック OK |

### 4. (B) 個別の確かめ（B1〜B10。画面写真は `e2e-output/antigravity-phase9/`）
| 項目 | 判定 | 確認内容 | 画面写真 |
|---|---|---|---|
| B1 文法カード（第16〜20章）・表の図・読みの行の折り返し | 合格 | `all-clear.json` の遊び直し（章折りたたみ見出しを開いて遷移）で第16〜20章の文法カード9枚（`grammar_032`〜`040`）を幅 **375px・1280px** で全件確認（116/116 OK）。①**吹き出しの形**：先生の吹き出しが見出しごとに並び、図はそのすぐ下に出る。②**分かれ道の図**：375px・1280px とも縦並び（仕様どおり）、例の韓国語（`갈 때`・`만들 때`・`먹을 때` 等）が途中で折れない。③**表の図**（`grammar_032`・`035`）：列見出しと行が揃い、韓国語マス全体がボタン（44px以上）で押下時に韓国語読み上げ（`먹어요`・`보다`、`ko-KR`）が発動。375px でも韓国語は折れず日本語マスが折り返し枠内収まり。④**比べる図**：`grammar_040` の「`부산에 갈 때`」「`부산에 갔을 때`」を含め2語比較が崩れなし。⑤**図の読みの行（`.figure__reading`）**：DOM Range 計測および目視で全9枚とも語の途中で折れず空白で折り返すことを確認。特に `grammar_038`（375px）は「`マンドゥン ジョギ` / `イッソヨ`」と空白位置で折返し、`grammar_034`（375px）も「`ヨンファルル ボゴ` / `イッソヨ`」と空白位置で折返し。⑥全カードで枠はみ出し・横スクロールなし・ボタン44px以上。エラー 0件 | `B1-grammar_032-375.png`〜`B1-grammar_040-375.png`, `B1-grammar_032-1280.png`〜`B1-grammar_040-1280.png` |
| B2 第16章：釜山 | 合格 | ①(a) `ch16-start.json` → マップに地区タブ「`釜山`」があり、釜山マップに「`おばあさんの家`」・「`🚇 釜山駅（ソウルへ）`」等が出て全札がマップ絵の内側・重なりなし（375px・1280px）。②おばあさんの家に**ハナのおばあさん（立ち絵）**が立ち、「おばあさんに会う」（`event_073`）でおばあさんの紹介カード（`박순자`）および標準語での学習・会話を確認。③(b) `ch16-busan-visits.json` → HUD が「`好きな順に：魚市場・海辺（残り2）`」、釜山マップに「`おばあさんの家`」「`海辺`」「`魚市場`」「`🚇 釜山駅（ソウルへ）`」がすべて絵の内側・重なりなし（375px・1280px）。魚市場（`event_076`）では魚市場の曲（`fish_market`）が読込まれ、魚市場の店の人は**名札「`魚市場の店の人`」のみ（立ち絵なし）**で `어서 오이소!` と台詞が出現。読み物「魚市場の値札」（`reading_014`）は回答前訳なし・4問（`회` 探し含む）回答後に全行の日本語訳表示。続けて海辺（`event_077`）も完走。④2か所完了後におばあさんの家に `event_078` が出現し、完了でトースト「`🎁 家具「座布団」をもらいました`」と「`第16章 クリア`」画面を確認。⑤釜山マップの「`🚇 釜山駅（ソウルへ）`」押下で「`家の近く`」マップへ遷移。⑥(c) `all-clear.json` → おばあさんの家の「もう一度遊ぶ」（第16章見出し）から第16章イベントを遊び直せることを確認。エラー 0件 | `B2-ch16-start-map-375.png`, `B2-ch16-start-map-1280.png`, `B2-grandma-house-375.png`, `B2-grandma-intro-375.png`, `B2-busan-all-unlocked-map-375.png`, `B2-busan-all-unlocked-map-1280.png`, `B2-fish-market-facility-375.png`, `B2-fish-vendor-nameplate-375.png`, `B2-reading014-before-375.png`, `B2-reading014-after-375.png`, `B2-busan-beach-facility-375.png`, `B2-ev078-cushion-gift-375.png`, `B2-ch16-end-375.png`, `B2-exit-to-seoul-375.png`, `B2-allclear-grandma-replays-375.png`, `B2-replay-ch16-started-375.png` |
| B3 第17章：映画館 | 合格 | ①(a) `ch17-cinema.json` → 繁華街マップの左上フィルム飾りの建物の上に「`映画館`」の札があり他札との重なり・はみ出しなし（375px・1280px）。映画館画面に**映画館の人（立ち絵 `조성민`）**が立ち、映画館の曲（`cinema`）が読込・再生されることを確認。②「チケットを買う」（`event_080`）で映画館の人の紹介カードとチケット会話（`cinema_001`）を確認、`G열` の読み上げテキストが `지열`（`네, 지열 7번하고 8번이에요...`）に変換されて `ko-KR` 読み上げに渡ることを確認。③(b) `ch17-cinema-order.json` →「つづきから」で売店注文（`order_006`）から開始、売店4品（`popcorn`・`cola_cup`・`hot_dog`・`butter_squid`）の絵がすべて読込表示され、「書く」で `팝콘 하나 주세요` と書いて「`注文できました！`」を確認。`reading_015`・聞き取りまで終えて映画館に戻ると「`注文する（メニューを見る）`」ボタンがあり再利用可能。④任意項目「映画を見る」（`event_081`）も完走し、一枚絵（映画館スクリーン）と財布を探してもらう会話（`cinema_002`）を確認。エラー 0件 | `B3-downtown-map-375.png`, `B3-downtown-map-1280.png`, `B3-cinema-facility-375.png`, `B3-cinema-staff-intro-375.png`, `B3-cinema-conv-Gyeol-375.png`, `B3-order006-start-375.png`, `B3-order006-success-375.png`, `B3-ev081-cinema-screen-cg-375.png`, `B3-ev081-lost-wallet-conv-375.png` |
| B4 第18章：家に友達を招く | 合格 | ①(a) `ch18-start.json` → 自宅 `event_084` を終え、`event_085`（「スジンさんと話す」）で背景が**玄関**に切り替わりスジンと会話後に部屋背景へ戻ることを確認。読み物（`reading_016`「引っ越し祝いの案内」）は**見出し「`送ったメッセージ`」・右寄せ黄色吹き出し（右上しっぽ）**で表示され、4問（`초대해요` 探し含む）回答後に全行の日本語訳が表示。②(b) `ch18-store-order.json` →「つづきから」でコンビニの引っ越し祝い買い物（`order_007`）から開始、`콜라 두 병 주세요` で「`買えました！`」。イベント完了後にコンビニへ戻ると「`買う（品物を見る）`」ボタンは**1つだけ**（`order_007` は `eventOnly`）。③(c) `ch18-party.json` → 自宅 `event_088`（「お客を迎える」）で一枚絵（引っ越し祝いテーブル）と乾杯の効果音 **`toast.mp3`**（`cup` ではない）の読込・再生を確認。完了トーストに家具2点が1行ずつ表示され、ふさがっている床（左手前）の行のみ「`🎁 家具「トイレットペーパーの包み」をもらいました。持ち物に入りました。「部屋を飾る」で置けます`」、空いていたラグの行は「`🎁 家具「花柄のラグ」をもらいました`」となり部屋背景へ即時配置されることを確認。エラー 0件 | `B4-ev085-entrance-sujin-375.png`, `B4-reading016-sent-msg-before-375.png`, `B4-reading016-sent-msg-after-375.png`, `B4-order007-start-375.png`, `B4-order007-success-375.png`, `B4-store-after-ev086-375.png`, `B4-ev088-housewarming-cg-375.png`, `B4-ev088-two-gifts-notice-375.png` |
| B5 第19章：先生に会う | 合格 | ①(a) `ch19-start.json` → 自宅 `event_090` のおはなしで先生が**ビデオ通話の枠**で出ることを確認。次の本屋 `event_091`（「本屋の前に行く」）ではおはなし冒頭が**家の近くの道（`street`）背景＋先生の立ち絵（通話枠なし）**で始まり、本屋に入る場面で**本屋（`bookstore`）背景**へ切り替わることを確認。②(b) `ch19-book.json` →「つづきから」で2冊目の絵本「**`흥부와 놀부`**」が始まり、絵本の曲（`book`）の読込・再生、全8ページの絵（`heungbu_1`〜`8`）・韓国語・読み・日本語訳切替を最後まで通読。③(c) `ch19-cafe-teacher.json` → カフェに**先生**が立ち（ジフンではない）、`event_092` で一枚絵（窓ぎわのテーブル `cafe_topik`）・先生との会話2本・家具「`絵本と本のかご`」をもらう知らせ（持ち物案内つき）を確認、終了後にカフェへ戻ると**ジフン**に戻ることを確認。④(d) `all-clear.json` → 本屋の絵本コーナーに読んだ順（`桃太郎` → `フンブとノルブ`）で並び、**小さい表紙（幅 96px）が題の横（flex 横並び・ボタン高 94px）**に表示、押して読み返せることを確認。⑤同データで自宅「部屋を飾る」→ カタログに「**韓国の地図**」（`지도`・壁（右）・360コイン。Lv.14 のため購入可）が並ぶことを確認。エラー 0件 | `B5-ev090-teacher-videocall-375.png`, `B5-ev091-street-teacher-standing-375.png`, `B5-ev091-bookstore-entered-375.png`, `B5-book002-page1-375.png`, `B5-book002-page8-375.png`, `B5-cafe-teacher-before-375.png`, `B5-ev092-cafe-topik-cg-375.png`, `B5-ev092-teacher-conv1-375.png`, `B5-ev092-basket-gift-375.png`, `B5-cafe-jihun-after-375.png`, `B5-book-corner-375.png`, `B5-book-corner-replay-375.png`, `B6-catalog-cherry-vase-375.png`（韓国の地図も同画面下部） |
| B6 第20章：韓国生活半年（桜の公園・第2部の終わり） | 合格 | ①(a) `ch20-start.json` → 自宅 `event_094` で先生ビデオ通話・`grammar_040`・ハナからのメッセージ（`reading_018`：左寄せ白吹き出し・見出し「`メッセージ`」）を確認、完了後 HUD「`好きな順に：カフェ・自宅・市場（残り3）`」および3施設と繁華街タブの目標印を確認。②(b) `ch20-visits-1.json` → HUD「`好きな順に：自宅・市場（残り2）`」、自宅 `event_096` で玄関背景切替→終了後部屋に戻ることを確認。③(c) `ch20-market-order.json` → 市場花見注文 `order_008` でおかみの最初台詞「`뭐 드릴까요? 포장해 줄게요!`」確認、`김밥 두 줄 주세요` で注文成功、完了後の市場画面に「`注文する（メニューを見る）`」ボタンは**1つだけ**（`eventOnly`）。④(d) `ch20-cherry-park.json` → 公園画面は**ふだんの公園背景・誰も立たない**。`event_098` で**桜の公園背景（`cherry_park`）・ハナのおばあさんの立ち絵**・一枚絵（`cherry_picnic`：ナレーション後に消去）・おばあさん会話 `park_005`（承認前の直し後の訳「`あらまあ、来たかい！今度はソウルで会えたねえ。`」確認）・ハナ会話 `park_006` を完走。完了トースト「`🎁 家具「桜色の手編みの敷物」をもらいました。持ち物に入りました。「部屋を飾る」で置けます`」確認、公園画面に戻ると**ふだんの公園背景に戻る**。⑤(e) `ch20-last.json` → 自宅 `event_099` で結びのナレーション「`ソウルでの毎日は、これからも続いていく。明日は、どこへ行こうか。`」、第20章クリア画面、トースト「`🏆 実績「第2部クリア」`」、完了後 HUD「`韓国に来て半年。桜の下で、みんなとこれまでをふり返りました！好きな場所で、いつでも遊び直せます`」（「準備中」なし）を確認。⑥(f) `all-clear.json` → 実績一覧いちばん下に「`第2部クリア`」（`第20章をクリアする`・コイン100・🏆達成済み）、カタログに「**桜の枝を挿した大きなつぼ**」（`항아리`・床（右手前）・380コイン）が並ぶことを確認。エラー 0件 | `B6-reading018-received-msg-375.png`, `B6-map-3goals-town-375.png`, `B6-map-3goals-downtown-375.png`, `B6-ev096-entrance-375.png`, `B6-order008-start-375.png`, `B6-order008-success-375.png`, `B6-market-after-ev097-375.png`, `B6-park-normal-before-375.png`, `B6-ev098-cherry-park-grandma-375.png`, `B6-ev098-cherry-picnic-cg-375.png`, `B6-ev098-park005-grandma-conv-375.png`, `B6-ev098-rug-gift-375.png`, `B6-park-normal-after-375.png`, `B6-ev099-closing-narration-375.png`, `B6-ev099-ch20-end-375.png`, `B6-ev099-achievement-toast-375.png`, `B6-final-hud-375.png`, `B6-achievements-list-375.png`, `B6-catalog-cherry-vase-375.png` |
| B7 家具（第16〜20章で増えた10点） | 合格 | `furniture-all.json` → 自宅「部屋を飾る（家具）」→「持ち物」に第16〜20章の10点（座布団・波の絵の額・映画のポスター・ポップコーンの機械・トイレットペーパーの包み・花柄のラグ・絵本と本のかご・韓国の地図・桜色の手編みの敷物・桜の枝を挿した大きなつぼ）がすべて並ぶことを確認。全10点を4組み合わせ（壁右のポスター／韓国の地図 × 窓そばのフロアランプ／背の高い観葉植物、ラグ2種 × 床左手前3種＆ローテーブル、床右手前2種 × 窓そば）で配置し **375px・1280px** の全写真を目視確認：①全10点とも浮き・壁埋まり・不自然な白縁なく自然配置。②ポスター・韓国の地図とフロアランプ・観葉植物の重なりは奥行きとして自然（半分以上視認可能、開発者承認どおり）。③**桜色の手編みの敷物**は左側がベッドの下に収まり、ベッドの枠・脚が手前に出ていることを目視確認。④持ち物で「`벚꽃`」（桜色の手編みの敷物）と「`항아리`」（桜の枝を挿した大きなつぼ）をタップし意味の窓が出ることを確認。エラー 0件 | `B7-01-owned-list-375.png`, `B7-combo1-wave-poster-lamp-cushion-popcorn-sakurarug-375.png`, `B7-combo1-wave-poster-lamp-cushion-popcorn-sakurarug-1280.png`, `B7-combo2-wave-map-plant-basket-vase-floralrug-375.png`, `B7-combo2-wave-map-plant-basket-vase-floralrug-1280.png`, `B7-combo3-wave-poster-plant-tp-vase-sakurarug-375.png`, `B7-combo3-wave-poster-plant-tp-vase-sakurarug-1280.png`, `B7-combo4-wave-map-lamp-cushion-popcorn-floralrug-375.png`, `B7-combo4-wave-map-lamp-cushion-popcorn-floralrug-1280.png`, `B7-gloss-벚꽃-375.png`, `B7-gloss-항아리-375.png` |
| B8 基礎ドリル（第16〜20章の6つと一覧の並び） | 合格 | `all-clear.json` → 自宅「勉強する」→「ドリル・テスト」。①基礎ドリル23テーマがID順（出てきた章の順）に並び、最初が「`数字（漢数詞）`」、最後の3つが「`「〜したことがある」`」「`「〜とき」`」「`第2部のまとめ`（`正解 0 / 18`）」であることを 375px・1280px で確認。②第16〜20章の6種すべてを開き、先生の説明文が出て「はじめる」で各3問回答できることを確認。③「`第2部のまとめ`」は第11〜19章の文法カード18枚の形を集めた全18問収録（1回10問出題）を確認。※なお「`尊敬の言葉`」は教材 `src/data/drills/honorific.json` の `notes`（「図はなし（特別な言葉の表は grammar_032 の吹き出しにある）」）どおり図なし・説明文のみであった（`QA_PHASE9.md` B8 記述との差異は改善提案に記載）。エラー 0件 | `B8-drill-list-375.png`, `B8-drill-list-1280.png`, `B8-drill-honorific-intro-375.png`, `B8-drill-progressive-intro-375.png`, `B8-drill-conditional-intro-375.png`, `B8-drill-experience-intro-375.png`, `B8-drill-when-intro-375.png`, `B8-drill-part2_review-intro-375.png`, `B8-drill-part2-q1-375.png` |
| B9-1 地区の切り替え（QA_PHASE5 B3 回帰） | 合格 | ①`ch07-start.json`：市場開放前は地区切替なし・目標は駅。駅 `event_025` 完了後は「家の近く」「繁華街」切替（44px以上）が出て目標（市場）のある繁華街が先に出、家の近くに切替えると繁華街タブに目標印。②`ch08-start.json`：目標（カフェ）のある家の近くが先に出る。③`ch10-visits-2.json`：家の近く（目標自宅）が出て繁華街タブに目標印、切替で市場に目標印。エラー 0件 | `B9-1-ch07-before-market-375.png`, `B9-1-ch07-after-market-375.png`, `B9-1-ch10-visits2-map-375.png` |
| B9-2 第10章：好きな順に訪ねるイベント（QA_PHASE5 B9 回帰） | 合格 | ①`ch10-visits-2.json`（幅320px）：HUD「`好きな順に：自宅・市場（残り2）`」が途中で折れず横スクロールなし。②`ch10-start.json`：`event_037` 完了後 HUD「`好きな順に：カフェ・コンビニ・自宅・市場（残り4）`」。逆順（市場→自宅〔玄関切替確認〕→コンビニ→カフェ）で訪問し、HUD が `残り3` → `残り2` → 単独目標（カフェ）→ ポジャンマチャ（市場）へ変化すること、カフェ `cafe_014` で書く答え `친구하고 영화를 봤어요.` が正解することを確認。エラー 0件 | `B9-2-ch10-visits2-hud-320.png`, `B9-2-cafe014-write-375.png` |
| B9-3 第14章：雪の公園と一枚絵（QA_PHASE8 B7 回帰） | 合格 | ①`ch14-snow-park.json`：公園はふだんの背景（雪なし）→ `event_062` 中に雪の公園背景へ切替→完了後にふだんの公園背景へ戻る（桜の公園追加の影響なし）。②`all-clear.json`：おはなしのアルバム第14章「お菓子の花束」で一枚絵（`snack_bouquet`）が 375px・1280px で正常表示。エラー 0件 | `B9-3-snow-park-375.png`, `B9-3-cg-snack-bouquet-375.png`, `B9-3-cg-snack-bouquet-1280.png` |
| B9-4 基礎ドリルの一覧（QA_PHASE8 B3 回帰） | 合格 | `ch11-start.json`（第11章開始前）でも第2部の基礎ドリルがID順（出てきた章の順：先頭「数字（漢数詞）」〜末尾「第2部のまとめ」の全23テーマ）で一覧表示され、`all-clear.json` と並びが完全一致。「方向・位置」の絵の図（9札）も 375px・1280px で重なり・はみ出しなし。エラー 0件 | `B9-4-direction-375.png`, `B9-4-direction-1280.png` |
| B10 共通チェック | 合格 | B1〜B9（320px・375px・1280px）に加え、タブレット幅 **768px** で Phase 9 関連の全主要画面（`grammar_032`〔分かれ道・表〕・釜山マップ・おばあさんの家・魚市場・海辺・映画館・桜の公園の会話・注文3種〔映画館売店・コンビニ・市場〕・送ったメッセージ `reading_016`・受け取ったメッセージ `reading_018`・TOPIK の案内 `reading_017`〔375/768/1280px〕・絵本 `흥부와 놀부`・本屋の絵本コーナー・基礎ドリル一覧と第2部のまとめ・部屋を飾る画面・実績一覧）を検証（43/43 OK）：全画面で横スクロールなし・押せる所すべて44px以上・文字化け/はみ出しなし。セーブ途中再読み込み：第20章 `event_098`（桜の公園の会話）途中でページ再読み込み→「つづきから」で桜の公園背景・会話途中から正常再開を確認。全 (B) 項目を通じてコンソールエラー・警告 0件、通信失敗（`assets/char/`・`assets/bg/`・`assets/map/`・`assets/fur/`・`assets/room/`・`assets/cg/`・`assets/book/`・`audio/` 含む）0件 | `B10-grammar032-768.png`, `B10-busan-map-768.png`, `B10-grandma-house-768.png`, `B10-fish-market-768.png`, `B10-busan-beach-768.png`, `B10-cinema-facility-768.png`, `B10-order006-cinema-768.png`, `B10-order007-store-768.png`, `B10-order008-market-768.png`, `B10-reading016-sent-768.png`, `B10-reading017-topik-375.png`, `B10-reading017-topik-768.png`, `B10-reading017-topik-1280.png`, `B10-reading018-recv-768.png`, `B10-book002-768.png`, `B10-book-corner-768.png`, `B10-drill-list-768.png`, `B10-drill-part2-768.png`, `B10-cherry-park-conv-768.png`, `B10-mid-event-reload-resume-768.png`, `B10-room-furniture-768.png`, `B10-achievements-768.png` |

### 5. 要実機確認（B11）
- **人間が iPhone で確かめたこと（引用。判定なし。2026-12-28〜30、iPhone・Safari、`QA_PHASE9.md` 8章より）**：
  - 第16〜20章の絵（釜山のマップ・新しい背景・桜の公園・立ち絵・一枚絵・家具・絵本の絵）とストーリーの流れ（ハナのおばあさんが桜の公園に立つ所も）
  - 表の図・分かれ道の図・比べる図の見え方、図の読みの行の折り返しの直し（区切り5。空白の所で折れる）
  - 映画館の曲・魚市場の曲・乾杯の効果音
  - 絵本コーナーの小さい表紙
  - 実績「第2部クリア」の知らせと一覧・全部を終えたときの HUD の言葉
- **Phase 9 の要実機確認（未確認）**：
  - 第16〜20章の新しい会話の「話す」で答える
- **前の Phase から残っているもの（要実機確認・未確認）**：
  - 「話す」で答える（第5章のタメ口の会話・第10章の自由会話・注文）
  - 曲を素早く切り替えたときの音の聞こえ方
  - 「動きを減らす」がオンの端末での演出の初期値
  - 音声認識のないブラウザ（Firefox など）でマイクと「話す」が出ないこと
  - iPhone でホーム画面に追加したアプリとして起動したときの新しい版の切り替え

### 6. 不具合

#### BUG-019：e2e `phase3.mjs` が「縮める前の形を選んでください」（`전` → `저는`）で正解を誤判定し2回連続 NG になる
- **重大度**：Low（テストスクリプト `scripts/e2e/phase3.mjs` 側の不具合。ゲーム本体の正誤判定・復習記録は正常）
- **状態**：未対応
- **状態**：修正済み（再検証待ち）
- **状態**：再検証OK
- **対象**：A4（`scripts/e2e/phase3.mjs` L184〜185）、画面幅 1280px
- **再現手順**：
  1. `node scripts/e2e/phase3.mjs https://thintaka7-sys.github.io/seoul-life/` を実行する。
  2. 幅1280 の「形が変わる言葉（今日の復習・20問）」で、`vocab_031`（見出し語 `저`、縮約形 `전`、`parts: ["저", "는"]`）の「縮める前の形を選んでください」が出題されたとき、ランダムに並ぶ誤答選択肢の中に `저` で始まる別語（`저건`・`저것` 等）が正解 `저는` より前に並ぶと再現する（今回2回連続で再現）。
- **期待する動き**：
  - `phase3.mjs` が `전` の正解として `저는` を選び、20問すべてに正解して `124/124 OK` となる。
- **実際の動き**：
  - 1回目 `123/124 OK`（記録19件、`전` 欠け）、2回目 `122/124 OK`（`formLog: [{"i":0,"heading":"縮める前の形を選んでください","prompt":"전","answer":"저","feedback":true},{"i":20,"heading":"縮める前の形を選んでください","prompt":"전","answer":"저","feedback":true}]`）。
  - 原因：`scripts/e2e/phase3.mjs` L184 が「縮める前の形」に対して `target.f.parts.join('')`（`저는`）ではなく `target.v.base?.korean ?? target.v.korean`（`저`）を `answer` にしており、L185 が `plain(b).startsWith(answer)` で最初に一致した選択肢を押しているため、`저` で始まる誤答選択肢が `저는` より上にあると誤クリックする（従来「まれに19問しか答えられない／1件欠ける」として記録されていたゆらぎの直接原因）。
- **直し方の案**：
  - `scripts/e2e/phase3.mjs` L184 で `heading.includes('縮める前の形')`（または `target.f.kind === 'contraction'`）のときは `target.f.parts.join('')` を `answer` にし、L185 の一致判定も `startsWith` ではなく完全一致（空白除去後 `plain(b) === answer.replace(/\s+/g, '')`）にする。

#### BUG-020：e2e `playthrough.mjs`（公開URL・ヘッドレス Edge）で、開始直後の初回イベント（幅375px）のおはなし効果音ファイル確認が2回連続 NG になる
- **重大度**：Low（テストスクリプト `scripts/e2e/playthrough.mjs`／ヘッドレス Edge の `visibilityState: hidden` 復帰・小テスト前リロードとのタイミング競合。ゲーム本体は正常）
- **状態**：未対応
- **状態**：修正済み（再検証待ち）
- **状態**：再検証OK
- **対象**：A15（`--from 10 --to 10 --order reverse`）・A20（`--from 1`）で2回連続 NG、A17（`--from 20 --to 20 --order reverse`）の1回目でも発生（2回目で合格）。画面幅 375px
- **再現手順**：
  1. 公開URLに対して `node scripts/e2e/playthrough.mjs https://thintaka7-sys.github.io/seoul-life/ --from 10 --to 10 --order reverse --width both`（A15）または `--from 1 --width both`（A20）を実行する。
  2. 幅 375px の初回イベント（A15 は `event_037` `call.mp3`、A20 は `event_004` `car_door.mp3`、A17 1回目は `event_094` `call.mp3`）を通過する。
- **期待する動き**：
  - 初回イベントでも、おはなしの効果音ファイル（`audio/sfx/call.mp3`・`audio/sfx/car_door.mp3`）の読み込みが確認され `OK` になる。
- **実際の動き**：
  - 毎回冒頭に「（ページが勝手に見えない状態になったので、前に出した。1回目）」が出た直後の初回イベントのみ `NG`（A15：`355/356 OK`×2回、A20：`4649/4650 OK`×2回）。
  - ゲーム本体に不具合がないことの確認：同ラン内の幅1280（`1280 event_004 car_door.mp3`・`1280 event_037 call.mp3`）および後続イベント（A20 の `375 event_037 call.mp3`・`375 event_088 toast.mp3`・`375 event_094 call.mp3`、A15 の `375 event_043 call.mp3`）ではすべて `OK`。
  - 原因の見立て：`scripts/e2e/browser.mjs` の `visibilityTimer` は1秒間隔のポーリングのため、開始直後に Edge が一時的に `hidden` のまま初回イベントの `story` 段階に入ると `engine.ts` の `pageHidden` が `true` で `playSceneSound()` が音を鳴らさない、または公開URL（HTTPS）で `fetch('/audio/sfx/...')` が完了する前に同イベント内 `learn` 段階の `playWordQuiz()` が `reload()` を実行し `performance.getEntriesByType('resource')` が消去される。
- **直し方の案**：
  - `scripts/e2e/playthrough.mjs` L1104（`sfxTapped` で本物のマウス操作を送る直前）で `window.__realVisibility()` が `'hidden'` なら `Page.bringToFront` と `visibilityState === 'visible'` への復帰を待ってから操作し、さらに `playWordQuiz()` で `reload()` する前に、そのイベントの `story` 段階で鳴るべき効果音ファイルの読み込み完了を少し待つ（または `Network.requestWillBeSent` 側でも記録する）。

### 7. 改善提案
- **`QA_PHASE9.md` B8 の「尊敬の言葉」ドリルの図に関する記載**：`QA_PHASE9.md` 6章 B8 手順2に「「尊敬の言葉」は表の図が出る。ほかは図がない（説明の文だけ。それで正しい）。」と書かれているが、教材 `src/data/drills/honorific.json` の `notes` には「図はなし（特別な言葉の表は grammar_032 の吹き出しにある）」と明記されており、実画面でも説明文のみ（図なし）となっている。ゲーム・教材の仕様どおりの動きなので不具合ではないが、将来の手順書参照時のため差異をメモしておく。

### 8. 止めた項目
- なし（(A) A1〜A20・(B) B1〜B10 すべて最後まで完了）。

---

## Phase 9 再検証結果（2026-12-30、Antigravity）

### 1. 対象・検証環境・R0 の確認結果・判定
- **対象**：`QA_PHASE9_RECHECK.md`（BUG-019・BUG-020 の再検証、R0〜R5）および `QA_GUIDE.md`
- **日付**：2026-12-30
- **ブラウザ**：Microsoft Edge 159.0.4402.78（ヘッドレス、`HeadlessChrome/159.0.0.0 Edg/159.0.0.0`、Node.js v24.14.0。すべての項目で新規プロフィールを使用）
- **画面幅**：320px / 375px / 1280px（R1 は 320px・1280px、R2〜R5 は 375px・1280px）
- **R0 の 1・2（最新化とゲーム本体未変更の確認）**：
  - `git pull` 実施済み（`Already up to date.`、`origin/main` 最新コミット：`297684b`、`297684b3cf41ae7a8b0c6ba49b5357010e400d47`）。
  - `git diff --stat a2c6e65 origin/main -- src public index.html package.json` の出力は**空（変更なし）**であり、ゲーム本体が検証した版（`a2c6e65`）から変わっていないことを確認。
- **R0 の 3（公開URLの版の番号）**（https://thintaka7-sys.github.io/seoul-life/）：
  - 設定画面いちばん下の版の番号：`版 2026-12-30・297684b`（`origin/main` の最新コミット 7文字と一致。画面写真：`e2e-output/antigravity-phase9-recheck/R0-settings-375.png`）
  - タイトル画面の下に「開発版」の表示なし（画面写真：`e2e-output/antigravity-phase9-recheck/R0-title-375.png`）
  - 公開URLソース内の JS / CSS：`assets/index-COwKtDTU.js`・`assets/index-Cr_zlWoI.css`（再検証完了時の再確認でも `origin/main`・公開URLソースともに変更なし）
- **実行方針**：コードは一切変更せず、R1〜R4 は公開URLに対して1本ずつ単独で実行（特に R4 は完全単独実行、流し直しなし）。
- **判定**：**合格**（R1〜R5 すべて1回で合格。BUG-019・BUG-020 ともに **再検証OK**。新しい不具合なし、止めた項目なし）

### 2. R1〜R5 結果一覧
※「印の行の回数」は以下の3種の出力回数（いずれも NG ではない）：
- ① `（ページが勝手に見えない状態になったので、前に出した。n回目）`
- ② `（… 効果音のあるおはなしで、ページが見えない状態だったので、前に出してから進める）`
- ③ `（… 効果音 audio/sfx/〜.mp3 は、読み込みの記録がない〔読み込みが終わる前にページを開き直した〕ので、ファイルを頼んだ記録で確かめた）`

| 項目 | コマンド・確認内容 | 判定 | 結果の件数 | 時間 | 終了コード | 印の行の回数（①／②／③） | メモ |
|---|---|---|---|---|---|---|---|
| R1（1回目） | `node scripts/e2e/phase3.mjs <URL>` | 合格 | `124/124 OK`（コンソール・通信エラーなし） | 1分51秒（111秒） | `0` | ① 1回／② 0回／③ 0回 | BUG-019（A4）。形の問題20問すべて正解・初めて正解した記録20件 OK。流し直しなし |
| R1（2回目） | `node scripts/e2e/phase3.mjs <URL>` | 合格 | `124/124 OK`（コンソール・通信エラーなし） | 1分52秒（111.8秒） | `0` | ① 0回／② 0回／③ 0回 | BUG-019（A4）。2回連続で形の問題20問すべて正解・記録20件 OK。流し直しなし |
| R2 | `node scripts/e2e/playthrough.mjs <URL> --from 10 --to 10 --order reverse --width both` | 合格 | `356/356 OK`（コンソール・通信エラーなし） | 3分6秒（185.8秒） | `0` | ① 0回／② 0回／③ 0回 | BUG-020（A15）。幅375・1280 とも `event_037` の効果音 `call`（`audio/sfx/call.mp3`）OK。流し直しなし |
| R3 | `node scripts/e2e/playthrough.mjs <URL> --from 20 --to 20 --order reverse --width both` | 合格 | `394/394 OK`（コンソール・通信エラーなし） | 3分17秒（197.2秒） | `0` | ① 1回／② 0回／③ 0回 | BUG-020（A17）。冒頭で ①（1回目）が発生したが、幅375・1280 とも `event_094` の効果音 `call`（`audio/sfx/call.mp3`）OK。流し直しなし |
| R4 | `node scripts/e2e/playthrough.mjs <URL> --from 1 --width both`（完全単独実行） | 合格 | `4650/4650 OK`（コンソール・通信エラーなし） | 38分16秒（2296秒） | `0` | ① 0回／② 0回／③ 0回 | BUG-020（A20）。幅375・1280 とも `event_004` の効果音 `car_door`（`audio/sfx/car_door.mp3`）および全20章・98イベント・両幅の全項目 OK。流し直しなし |
| R5 | 基本の流れ（新規プロフィール、幅375px・1280px） | 合格 | `28/28 OK`（各幅14項目。コンソールエラー・警告 0件、通信失敗 0件） | 1分47秒（106.6秒） | `0` | 該当なし | 各幅とも新規プロフィールで `タイトル → はじめから → 第1章開始イベント（event_004）→ 自宅 → マップ → 自宅 → 図鑑（3/480語）` を通し、続いて設定「ファイルから読み込む」で `qa/phase9-saves/ch04-start.json` を読み込み `自宅 → マップ → カフェ → 会話（第3章「カフェで注文してみよう」・cafe_008 の選択肢応答と終了）→ マップ → 自宅 → 図鑑（58/480語）` を確認。全画面で横スクロールなし・画像表示崩れなし（画面写真：`e2e-output/antigravity-phase9-recheck/R5-*.png`） |

### 3. 不具合の再検証結果・新しい不具合・止めた項目
- **BUG-019**：**再検証OK**（R1 2回とも `124/124 OK`）
- **BUG-020**：**再検証OK**（R2 `356/356 OK`・R3 `394/394 OK`・R4 `4650/4650 OK`、いずれも1回で合格）
- **新しい不具合**：なし（次の不具合の番号は引き続き **BUG-021**）
- **止めた項目**：なし（R0〜R5 すべて完走）
