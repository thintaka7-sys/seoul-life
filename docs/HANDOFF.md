# 引き継ぎメモ（docs/HANDOFF.md）

新しいチャットの Claude Code が、これを読めば続きから作業できるようにするためのメモです。
仕様書（GAME_SPEC.md）・CLAUDE.md・docs/CONTENT_FORMAT.md に書いてあることは繰り返しません。

- 最終更新：2026-12-18（**Phase 7「AI会話」完了（見送り）**。開発者の承認。そのときの引き継ぎメモの全文は docs/archive/HANDOFF_phase7-complete.md）。その前：2026-12-16（Phase 6 完了）
- 更新のきまり：Phase が完了したら（人間の承認後）、このファイルを更新してコミットする（CLAUDE.md）。**このファイルには、今の状態・毎回守る決まり・次にやること・先送りの課題だけを書く**。Phase の途中の記録が長くなったら、完了のときに docs/archive/ に移す
- **新しいチャットで最初に読むところ**：このファイルの全部 → GAME_SPEC.md の冒頭・1章・12章（今の Phase）。ほかは4章の索引から、作業に関わるものだけ読む
- 文中の「2章「…」」「3章「…」」（移したファイルの中や表の中の古い書き方）は、分ける前の章の番号：2章は docs/DECISIONS.md、3章は docs/PROCEDURES.md、5章・6章は docs/archive/HANDOFF_phase6-complete.md

---

## 1. 今の状態

| 項目 | 内容 |
|---|---|
| 完了した Phase | Phase 0、1、1.5、2（2026-11-20 承認）、2.5（2026-11-21）、2.6（2026-11-22）、3（2026-11-25 承認）、4（2026-11-30 承認。Antigravity の検証（2026-11-26）は合格・不具合なし。そのあと人間が iPhone で家具の見え方などを確かめ、直した）、**5「第4章〜第10章と街の拡張」（2026-12-12 承認。Antigravity の検証（2026-12-11）は Critical・High なし。BUG-011〜013 を直し、再検証で合格。検証のあとの直しは人間が iPhone で確かめた）**、**6「仕上げ・公開」（2026-12-16 承認。Antigravity の検証（2026-12-15）は Critical・High なし。BUG-015〜017 を直し、再検証（2026-12-16）で合格）**、**7「AI会話」（2026-12-18、見送りで完了。開発者の承認。ゲーム本体は変えていないので Antigravity の検証なし。評価と試しの結果、正式機能にしない。理由と「次に試すなら」は docs/AI_CONVERSATION.md「Phase 7 の結論」）** |
| 今の Phase | **なし**（次は第2部（第11章〜）の相談。2章）。Phase 7 の記録は docs/archive/HANDOFF_phase7-complete.md、Phase 6 の記録は docs/archive/HANDOFF_phase6-complete.md 5章 |
| 公開URL | https://thintaka7-sys.github.io/seoul-life/ （main に push すると GitHub Actions が検査・ビルド・公開する）。検索サイトには載せない（2章） |
| 最新のコミット | `git log -1` で確認。Phase 5・6 の主なコミットは docs/archive/HANDOFF_phase6-complete.md の1章・5章 |
| 画面に出しているバージョン | **タイトル画面の「開発版」の表示は、Phase 6 の完了のときに消した**（開発者の希望。PHASE6_PLAN 3-2・Q7、GAME_SPEC 3-1 A・G。e2e の phase4.mjs が「出ていない」ことを確かめている）。**版の番号は設定の画面のいちばん下**（「版 2026-12-16・3916430」の形。最後のコミットの日付と番号。build のときに `vite.config.ts` が git から入れる（`__BUILD_INFO__`・`src/app/buildInfo.ts`）。手元でコミットしていない変更があると番号に「+」。遊び方の「困ったときは」が、この番号を知らせてもらう案内） |
| 仕様書 | GAME_SPEC.md **v2.22**（2026-12-18。12章の Phase 7 に「見送り」を書いた。v2.22 からの変更履歴は18章、v2.21 までは docs/archive/GAME_SPEC_CHANGELOG.md）。中身はすべてゲームに入っている（Phase 7 の AI会話は見送り） |
| 単体テスト | 73ファイル・1103件（すべて成功。2026-12-18、Phase 7 完了。Phase 6 完了から増えた34件は AI会話の評価のスクリプト scripts/ai-eval/aiEval.test.ts） |
| ブラウザでの確認 | `scripts/e2e/` の15本（docs/PROCEDURES.md「ブラウザでの確認」、件数は `scripts/e2e/README.md`）。最後の結果（2026-12-16、Phase 6 完了。手元の preview）：chapters 301・phase2 91・phase3 114・phase25 252・phase26 108・phase4 196・screens 79・silent-mode 48・old-saves 25・qa-saves 42・note 133・ux 50・howto 44・playthrough --from 1 で 1934・--from 10 で 346・reverse で 350・第1章だけ（2つの幅）154・幅320 で 78、すべて成功。pwa-update は 16/18（A の2件。5章の先送りの課題）。phase25・phase26 は出る問題の形で件数が少し動く。手元で全部を1本ずつ流して約55分（--from 1 が約17分）。Phase ごとの結果の移り変わりは docs/archive/HANDOFF_phase6-complete.md の1章 |
| QA_REPORT.md | BUG-001〜017 すべて再検証OK。Phase 6 は Antigravity の検証（2026-12-15）で Critical・High なし。BUG-015（Medium）・016・017（Low）を直し、再検証（2026-12-16）で合格。最後に「Phase 6 完了の記録」（2026-12-16）。**次の不具合の番号は BUG-018** |
| セーブデータ | **v8**（`seoul-life:save`。v7 に、読んだ絵本の記録 `progress.booksRead` を追加（Phase 5 の第6章）。`src/storage/saveData.ts` の `SaveDataV8`）。設定は **v8**（`seoul-life:settings`。v7 で最後に書き出した日時 `lastExportAt`、v8（Phase 6 区切り1）で単語の小テストのオン・オフ `wordQuiz`。初めはオン。書き出しに入れる）。Phase 5 で形式を変えたのは v8 の1回だけ。**Phase 6 区切り2（2026-12-13）でセーブデータを v9 に**（ノートの書き取りの記録 `note`：先生の説明を見たか `introSeen`・書いた回数 `sessions`・「もう一度書く」リスト `retry`・経験値が付いた日と回数 `xpDay`。`SaveDataV9`）、**設定を v9 に**（ノートの日本語のヒント `noteHint`。初めは出す。書き出しに入れる） |

**中身（第1〜10章）**
- 章：`src/data/chapters/chapters.json`（第1〜10章）、イベント `src/data/events/`（event_001〜043）。章ごとの施設・人物・仕組み・コミットの表は docs/archive/HANDOFF_phase6-complete.md の1章
- 教材の件数（2026-12-10。`src/data/content.test.ts` の「教材の件数（第10章まで）」で確かめている）：単語259・文法21・会話32・イベント42・おはなし32・読み物8・リスニング47・コラム10・基礎ドリル12テーマ・章末テスト10・家具34点（カタログ27・節目4・物語の中でもらう3（furniture_024 写真の額・furniture_031 クマのぬいぐるみ・furniture_033 花びん））・絵本1。すべて reviewed: true（`npm run content:status -- --strict` で未確認0件）
- 施設9（自宅・カフェ・コンビニ・本屋・公園・駅は「家の近く」、市場・薬局・ポジャンマチャは「繁華街」）、地区2、人物12（名前と立ち絵があるのは 윤하나・이수진・정민호・한지훈・장서연・서현우・강미옥・오윤재 の8人。名札だけは taxi_driver・airport_staff・passerby、声だけは announcement）
- 確認状況の一覧は `npm run content:status`（`--strict` で reviewed: false があれば終了コード 1）
- Phase 6 で足したもの：単語の小テスト（GAME_SPEC 4-2）、ノートの書き取り（4-12）、読み込み中の画面、遊び方の画面、設定の画面の版の番号（決まりは docs/DECISIONS.md「Phase 6 で決めたこと」）

---

## 2. 次にやること

- **第2部（第11章〜）の相談**（章を細かく分けるか、まとめられる内容はないか）。教材担当と開発者で決める。
- 先送りの課題（5章）のうち「次の Phase で調べる」としたもの：e2e pwa-update の A。

---

## 3. 毎回守る決まり

### 進め方・やり取り
- 人間の依頼は日本語。報告も日本語で、CLAUDE.md の報告の書式に従う。
- 計画の「仕様の不明点」は Q1, Q2… と番号を付け、選択肢と推奨案を出す。返事は「推奨どおり」＋追加の指示、という形で来ることが多い。
- 利用上限などで途中で止まる場合は、作業の順番のどこまで終わったかを報告してから止まる。
- 依頼の中で「ここまで終わったら報告」と区切りを指定されることがある。そのときは区切りでコミットして報告し、指示どおり先へ進む。Phase 3 は3回の区切り（教材の形 → 物語の仕組み → 学習の仕組みと仕上げ）で進めた。
- 人間は、スマホでの確認の結果を「1〜n の番号つきのお願い」で送ってくる。「できたら報告」と「計画をください」が混ざることがあるので、どちらかを読み分ける（計画を求められた項目は、承認まで実装しない）。
- 原因が分からない不具合は、推測で直す前に「原因の見立て・直し方の案・人間が確かめる手順」を短く報告して止まる（2026-11-25 のマナーモードの件で、人間がこの進め方を求めた）。
- コミットは、このリポジトリだけの設定で user.name `thintaka7-sys`、メールは GitHub の noreply アドレス（`git config user.email` で確認）。本名・個人のメールアドレスをコミットや外部への送信に入れない。
- コミットメッセージは日本語で、最後に `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` を付ける。
- `gh` コマンドは入っていない。公開の完了は GitHub API（`https://api.github.com/repos/thintaka7-sys/seoul-life/actions/runs?per_page=1`）で確かめる。
- GAME_SPEC.md・CONTENT_STYLE.md・つまずきリスト・ART_GUIDE・SOUND_GUIDE・教材の計画（PHASE3_MATERIALS_PLAN・PHASE5_MATERIALS_PLAN。今は docs/archive/）は、人間か教材担当が更新して届くことが多い。届いたらそのままコミットに含める（中身は書き換えない）。作業ツリーで変わっているのに指示がないときは、報告で「コミットしていない」と書き、人間に聞く（区切り6 の PHASE5_MATERIALS_PLAN は、そのあと人間の指示でコミットした）。

### 検証（QA_REPORT.md）の扱い
- 人間が、Antigravity 向けの検証の依頼を Claude Code に送ったことがある（2026-11-22）。そのときは「Claude Code が実施」と明記して記録し、人間の意向でその記録を残した。Antigravity の記述は変えない。
- Antigravity は、不具合の状態を移り変わりのまま2行で残す書き方（「修正済み（再検証待ち）」の下に「再検証OK」）をすることがある。そのまま取り込む。
- Antigravity の Phase ごとの検証結果は、QA_REPORT.md の後ろに「Phase n 検証結果」として届く。届いたらそのままコミットに含める。
- Phase 5 の検証（2026-12-11）の間は、公開URLの版を変えないため、Claude Code は main に push しなかった（人間との約束。Phase 5 の完了（2026-12-12）で外した）。Phase 6 の検証（2026-12-15〜16）の間も同じ約束をし、**Phase 6 の完了（2026-12-16）で外した**。次の検証で同じ約束をするかは、そのとき人間と決める。
- 終わった Phase の検証の記録（Phase 0〜6）は、Phase 6 の完了のときに docs/archive/QA_REPORT_phase0-6.md に移した（中身はそのまま。書き換えない）。QA_REPORT.md には、重大度の基準・状態の流れ・検証記録の表・要実機確認・改善提案・最後の完了の記録を残し、次の検証の結果はその後ろに書いてもらう。次の不具合の番号は BUG-018。

### 技術
- 追加したパッケージ：es-hangul（ハングルの組み立て、Phase 1）、sharp（画像の加工。開発用のみ、Phase 1.5）、vite-plugin-pwa（PWA。開発用のみ、Phase 4）。ほかは追加していない（音声認識の型は `src/audio/recognition.ts` で自前で定義。Phase 5 でも足していない）。追加するときは必ず確認を取る。BGM の加工の ffmpeg はパッケージではなく、PC に入っているものを使う。
- ハングルの音節の分解・組み立ては `src/learning/hangul/jamo.ts`。小テストとリスニングの問題は乱数を引数で受け取り、テストでは種を固定する。
- lint は oxlint（`--deny-warnings`）。`src/game`・`src/learning`・`src/data`・`src/storage` から画面（components・pages・app）を読み込むと lint でエラーになる。
- TypeScript 7 は `noUncheckedIndexedAccess` あり。`scripts/` は Node 24 で `.ts` を直接動かす（import には `.ts` の拡張子を付ける）。
- 元の画像（PNG・JPEG）と元の音は git に入れない。加工した WebP・MP3 と一覧（manifest.json・audio.json）だけをコミットする。
- 教材データに問題があると、そのデータだけ除外してゲームは動き続ける（タイトル画面に件数が出る。開発時のみ）。
- Service Worker は Phase 4 の PWA で入れた（vite-plugin-pwa）。新しい版の切り替え方と保存のしかたは、2章「PWA：新しい版の切り替えと保存」。

### 区切りの進め方（Phase 5・6 で使った形）
1. 教材担当が `content-inbox/phase5-chN/` に、`src/data/` と同じフォルダの形で教材を置く（ChatGPT の確認済み・reviewed: true）。人間が依頼文（ファイルの一覧・件数・新しく要るもの・遊び通して確かめること）を送ってくる。直しは `phase5-chN-fix` のような別のフォルダで届く。
2. **計画**を出す（作る物・作らない物・変えるファイル・テスト・Q1, Q2…の不明点と推奨案）。承認の返事が来るまで `src/` を変えない。
3. 計画の前に、**別の worktree で先に検証する**（教材を src に入れて validate・typecheck・test を流し、足りない登録（施設・人物・背景・図・効果音のID など）を洗い出して計画に書くため）。作業ツリーの src は承認まで変えない。手順：
   - `git worktree add <スクラッチの場所>/wt HEAD`
   - `node_modules` はつなぐ：`cmd //c mklink /J <wt>\node_modules <本体>\node_modules`
   - 教材を `<wt>/src/data/` に写して `npx tsc -b`・`npx vitest run` を流す
   - **片づけるときは、先につなぎを外す**（`cmd //c rmdir <wt>\node_modules`）。そのあと `git worktree remove --force <wt>`。外さずに消すと、本体の node_modules の中身まで消えるおそれがある
   - **worktree で `npm run assets` を試したときは、本体で取り込む前に `node_modules/.cache/room-cut` を消す**。切り出しの記録（cache）は node_modules の中にあり、つないだ worktree と共有される。消さないと、本体では絵のファイルが古いまま、manifest の `?v=` だけが worktree で作った版になる（区切り7 で起きた。家具の絵と一覧が食い違う）
4. 承認後に**実装**：教材をそのまま置き換え・追加する（**中身は変えない**。直したほうがよい点は報告して教材担当に戻す。例外は人間が認めたもの（図の札の x・y など）で、直した値を報告する）。絵・音を取り込み、テストの件数・表を直し、CONTENT_FORMAT など文書を直す。
5. typecheck・lint・test・build と e2e（chapters・phase2・phase3・phase25・phase26・phase4・screens・silent-mode・old-saves・playthrough）を流し、コミット → push → 公開URLでも playthrough と chapters を流す。
6. **報告**（日本語。CLAUDE.md の書式）。コミットの番号・変えたファイル・テストの件数（途中の NG と直したことも）・画面写真の場所（`e2e-output/` の下）・人間が iPhone で確かめる手順を入れる。
- コミットメッセージには、どのフォルダから組み込んだか（例：「content-inbox/phase5-ch9、reviewed: true」）を書く。
- **コミットしないもの**：`docs/MATERIALS_HANDOFF.md`（PCのフォルダの場所などが載っている）・`content-inbox/`・`content-drafts/`・`assets-inbox/seoul-life - ショートカット.lnk`。この4つは `.git/info/exclude`（この PC だけの除外。リポジトリには入らない）に書いてあるので、`git status` には出ない。content-inbox の中のフォルダは削除しない（開発者が手で消す）。
- 画面写真は、e2e の `--shots` か、その場で書く小さなスクリプト（`scripts/e2e/browser.mjs` の部品を使う）で撮る。区切り6 では、部屋の家具の組み合わせ（ラグ4種×窓のそば7種など）・図の札・名札の写真を撮った。スクリプトはスクラッチの場所に置いたので、リポジトリには残っていない。

### 教材とデータの形を変えるとき
- 章の中身は GAME_SPEC 5章、施設は 6-1・6-2、人物は 2-3。
- 新しい教材の種類・データの形を変えるときは、教材データの構造の変更なので確認を取る（Phase 5 では books/・districts/・`clock`・`style: "message"`・家具の afterEvent・giftEvent・`voiceOnly`・`staff` を、確認を取ってから足した）。
- セーブデータの形を変えるときも確認を取る（Phase 5 では v8 の1回だけ）。

### Windows での作業の注意
- 作業ツリーのファイルが CRLF になっていることがある。完全一致で書き換える前に、`sed -i 's/\r$//'` で LF にそろえる。
- 書き換えの小さなスクリプトは Python で書き、`python -I` で動かす。韓国語を `print` すると cp932 でエラーになるので、出さない（出すなら `sys.stdout.buffer` に UTF-8 で）。

### 公開までの流れ（毎回）
1. `npm run typecheck` / `npm run lint` / `npm run test` / `npm run build` がすべて通る
2. `npm run preview` で `scripts/e2e/` を流す
3. コミット → `git push origin main`
4. GitHub API で Actions の完了（conclusion: success）を確かめ、公開URLでも `scripts/e2e/` を流す

---

## 4. 必要なときに読むもの（索引）

| 作業 | 読むもの |
|---|---|
| 教材を組み込む・教材の形を変える | docs/CONTENT_FORMAT.md、docs/DECISIONS.md「教材まわり」「章立てと教材の置き方（Phase 3）」「メニューと読み物」、docs/CONTENT_STYLE.md、docs/STUMBLING_POINTS.md |
| 画面・操作・設定・「戻る」 | docs/DECISIONS.md「画面・遊び方」 |
| 音（BGM・効果音・読み上げ・マイク・マナーモード） | docs/DECISIONS.md「iPhone のマナーモードとマイク」「BGM と音素材」「「ゆっくり」の読み上げ」、docs/SOUND_GUIDE.md、docs/PROCEDURES.md「音の取り込み」 |
| 復習・練習・聞き分け・小テスト・ノート | docs/DECISIONS.md「復習と練習」「答えた後の見せ方」「聞き分け」「Phase 6 で決めたこと」 |
| 自宅・家具・成長・実績 | docs/DECISIONS.md「成長と自宅」、docs/PROCEDURES.md「家具を足すとき」、docs/PHASE4_HOME_PLAN.md（部屋の絵からの家具の切り出し。コードのコメントが指している） |
| 第4〜10章の仕組み（地区・絵本・一枚絵・好きな順に訪ねるイベントなど） | docs/DECISIONS.md「Phase 5 で決めたこと」 |
| 絵（立ち絵・背景・図・マップ） | docs/ART_GUIDE.md、docs/PROCEDURES.md「画像の取り込み」「人物・施設・図の絵のIDを足すとき」「背景IDの追加のしかた」 |
| PWA・新しい版の切り替え | docs/DECISIONS.md「PWA：新しい版の切り替えと保存」 |
| セーブデータ・設定の形を変える | docs/PROCEDURES.md「セーブデータの移行」 |
| e2e（ブラウザでの確認） | docs/PROCEDURES.md「ブラウザでの確認」、scripts/e2e/README.md |
| Antigravity の検証の準備 | QA_GUIDE.md、前回の手順 docs/archive/QA_PHASE6.md、検証用のセーブデータ qa/phase6-saves/（作り方は docs/DECISIONS.md「Phase 6 で決めたこと」の区切り6） |
| AI会話（Phase 7。見送り） | docs/AI_CONVERSATION.md（「Phase 7 の結論」に不採用の理由と「次に試すなら」）、GAME_SPEC 12章。評価を流し直すときは docs/ai-eval/README.md（スクリプトは scripts/ai-eval/。`npm run ai:eval`・`ai:report`・`ai:try`。キーは `.env.local` の GEMINI_API_KEY。git に入らない）。区切り0 の経緯と、採用した場合の区切り1 の方向は docs/archive/HANDOFF_phase7-complete.md |
| 経緯・前の Phase の記録・計画・変更履歴 | docs/archive/（README.md に一覧） |

---

## 5. 先送りにした課題

| 課題 | 今の動き | いつ決めるか |
|---|---|---|
| 初めて開いたときの表示の速さ | **直した（Phase 6 区切り3。A と B）**：`index.html` に読み込み中の画面（題・副題・「読み込み中…」。2秒たっても読み込み中なら「はじめて開くときは、少し時間がかかります」）を直接書き、真っ白の時間をなくした。タイトルのマップは小さい絵（約50KB）を先に出し、元の絵が読めたら重ねる。ゲーム本体（1.57MB。圧縮 0.39MB）を一度に読み、起動のときに教材を検査するのは変えていない（C・D は入れなかった）。前と後の数字は5章 | もっと速くしたくなったら、区切り0 の報告の C（タイトル画面だけ先に読む）・D（公開の版では起動のときに教材を検査しない） |
| 家具・アイテムの種類 | アイテムは家具だけ（部屋の6か所）。Phase 5 でも、章ごとに家具を2点ずつ足している（PHASE5_MATERIALS_PLAN の家具の表）。衣装・小物は作っていない（GAME_SPEC 7-3・15章） | 人間が依頼したら |
| 飛行機の音 | 使える素材がなく、空港のおはなしでは鳴らさない | 素材が見つかったら |
| ページを開いた最初からマナーモードで鳴る件（2026-11-25） | 再現せず。起動時の処理は変えていない | また起きたら `?debug=audio` の記録をもらって決める |
| 書く問題の違う文字の印の細かさ | 音節ごと | 困るという声があれば、字母ごとの印を提案する |
| 途中まで進めたセーブデータの扱い | 教材が差し替わると、途中のイベントは「同じ番号の段階」から再開する（範囲外なら最後の段階） | 教材の差し替えで困ったら提案する（セーブデータに教材の版を持たせる案。形式の変更なので要確認） |
| カフェの背景のコーヒーミルの模様 | 文字のように見える模様がある（Antigravity の検証では「文字状の破綻なし」） | 画像を作り直すときに一緒に直す |
| 主人公の名前をハングルで書くおまけ | 作らない（GAME_SPEC 15章の候補） | 将来 |
| e2e phase3 で、形の問題の「初めて正解した記録」が1件欠けた（2026-12-09、1度だけ。同時に「answered 19」）。Phase 6 区切り2 でも幅1280 で「19問しか答えられない」が1度 | **待ち方を直した（Phase 6 区切り3）**：選んだあと決まった0.15秒だけ待って「正解！」を読んでいたので、遅いと読めず、次の問題へのボタンも押せずに1問ずれていた。答えの表示が出るまで待ち（最大3秒）、次の問題に変わるのも待つ。正解と読めなかった問題は NG の詳しい内容に出す | また起きたら、NG に出た問題を見て調べる |
| e2e で、ボタンの 44px の確かめが1度だけ落ちた（event_001 の会話、幅1280、`--from 1` の長い回） | **待ち方を直した（Phase 6 区切り3）**：出入りの動きの終わりを待つ処理（`settle`）を共通の部品 `browser.mjs` に移し、どの e2e の `layoutCheck` も測る前に待つ | また起きたら、そのときの動きを調べる |
| クマのぬいぐるみの頭の右の縁に、冷蔵庫の線がごく細く切り出されて残っている | 部屋の同じ線の上に重なるので、組み合わせの写真では見えない | 気になると言われたら fill か絵の作り直し |
| クマのぬいぐるみの大きさ | 目安の範囲より大きい（取り込みの知らせ）。床の右手前の限界を y 60% に広げて取り込んだ | iPhone で不自然なら、絵を作り直す |
| 体の図の札の位置（幅1280） | 幅375で矢印が部分を指すように合わせ、1280 でも外れないように少し動かした。1280 では矢印の先の位置が少し違う。顔の図（face）は 2026-12-09 に両方の幅で確かめた（입 の y を 85.5 → 85 に直した） | 気になると言われたら |
| 繁華街の札のない建物 | 屋台のテントは第10章でポジャンマチャ（pocha）になった。病院・大きなカフェ・映画館は絵のまま（札なし） | 将来の候補（GAME_SPEC 15章）を作るとき |
| ポジャンマチャの曲 | 市場の曲（market）を使い回す（区切り7 の Q1 の A） | 開発者が夜の屋台の曲を作りたくなったら差し替える |
| e2e phase4 で、幅1280 の「ラグの印を押すと『ラグに置く』が見える」が1度だけ落ちた（2026-12-11、Antigravity の再検証の A7） | **待ち方を直した（Phase 6 区切り3）**：なめらかなスクロールの途中で測っていたので、見えるまで待つ（最大2秒） | また起きたら、スクロールの動きを調べる |
| e2e phase2 で、ハングルのレッスンの「音を聞いて」の問題の答えが見つからず止まった（2026-12-14、区切り4・5 の1回目。答えは「어」） | 「▶ 音を聞く」を押してすぐ `window.__spoken` を読んでいるので、前の問題の文字のままだったと見ている（流し直しで通った。2回目は CDP の命令が30秒で返らず止まった別の件） | また起きたら、押したあと読み上げた文字が変わるまで待つように直す |
| e2e で、ページが勝手に見えなくなり、写真の命令が止まる・音の確かめが NG になる（2026-12-14。公開URL・手元の両方） | **e2e の側で戻すようにした（Phase 6 区切り6）**：`browser.mjs` が1秒ごとに見え方を調べ、見えなければ `Page.bringToFront`。写真の命令は15秒で返らなければ撮り直す（5章の区切り6） | 原因が分かったら、対策を外すか考える。見えなくなる回数は各スクリプトの出力の「前に出した」で数えられる |
| e2e pwa-update の A「前の版のページは、自宅で押さなくても新しい版に読み直す」が不安定（2026-12-16。前の版 aa0565e → 今の版で、7回のうち5回、前の版のページが30秒待っても読み直さなかった） | **直す前の build を新しい版にしても同じように落ちる**ので、BUG-015 の直しのせいではない。新しい版が自分で読み直す B、開き直すと新しい版になる A の続きは毎回通る（遊ぶ人は、開き直したときに新しい版になる）。前に 026bff2 から流したときは通った。ページが勝手に見えなくなる件（5章の区切り6）と関係があるかは分からない | **次の Phase で調べる**（2026-12-16、Phase 6 の完了のときに開発者が決めた。開き直せば新しい版になるので、Phase 6 では直さない） |
| 幅320 で時計の図が2つ続くとき（第8章 event_030） | 時計の図（幅226px）が2つ横に入らず、縦に並ぶ。Phase 6 区切り3 で playthrough を幅320 で全章流して気づいた（e2e の「横に並ぶ」の確かめは幅375 以上を前提に書いてあり、1件 NG。ゲームの作りは変えていない） | 幅320 の端末で困ると言われたら、時計を小さくして並べるか決める（それまで e2e の幅320 は第1章だけ `--to 1` で流す） |

ほかに覚えておくこと（iPhone での確かめの記録は docs/archive/HANDOFF_phase6-complete.md 4章）：
- **Phase 5 で、iPhone での確認の結果をまだ受け取っていないもの**：机の脚・いすの背もたれの直し（4c2ba4d）のあと、アルバムで見返すおはなしの曲（7dfd915）。
- Phase 5 の要実機確認で、まだ確かめていないもの（docs/archive/QA_REPORT_phase0-6.md の「Phase 5 完了の記録」）：「話す」で答える（第5章のタメ口の会話・第10章の自由会話・注文）、本屋・駅・公園・コンビニの曲と絵本の曲（確かめた記録がない）、iPhone でのマップの地区の切り替え・家具の置き場所のタッチ操作。
- Phase 6 で、iPhone で確かめていないもの：曲を素早く切り替えたときの音の聞こえ方（BUG-015 の直しのあと。QA_REPORT「Phase 6 完了の記録」）。
- 未確認のまま：「動きを減らす」がオンの端末での演出の初期値、音声認識のないブラウザ（Firefox など）でマイクと「話す」が出ないこと（単体テストだけ）、iPhone 実機での `?debug=audio` の欄の見え方、iPhone でホーム画面に追加したアプリとして起動したときの新しい版の切り替え。
- **Android の実機は確かめない**（知り合いに Android の人はいない。2026-12-13、PHASE6_PLAN の Q6）。要実機確認の一覧から外した（QA_GUIDE の「実機確認が必要な項目」も iPhone だけにした）。QA_REPORT の過去の記録にある Android の行は変えていない。Android の「戻る」の作り（2章の `useBrowserBack`）はそのまま残す。
