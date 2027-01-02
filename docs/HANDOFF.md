# 引き継ぎメモ（docs/HANDOFF.md）

新しいチャットの Claude Code が、これを読めば続きから作業できるようにするためのメモです。
仕様書（GAME_SPEC.md）・CLAUDE.md・docs/CONTENT_FORMAT.md に書いてあることは繰り返しません。

- 最終更新：2027-01-03（**Phase 10「第3部（第21〜26章）」の途中：区切り6（第26章「韓国生活1年」。第3部と初級の最後の章）を 2027-01-03 に承認。次は Phase 10 の検証の準備（QA_PHASE10.md など）**）。Phase 9 は 2026-12-30 に完了（人間が承認）。Phase 9 の間の引き継ぎメモの全文（区切り0〜5・検証の準備・検証のあとの直し〔BUG-019・020〕の記録、e2e の結果の移り変わり）は docs/archive/HANDOFF_phase9-complete.md、Phase 9 で決めたことは docs/DECISIONS.md「Phase 9 で決めたこと」「Phase 9 の前の見直しで決めたこと」。その前の Phase は docs/archive/HANDOFF_phase8-complete.md・HANDOFF_phase7-complete.md・HANDOFF_phase6-complete.md
- 更新のきまり：Phase が完了したら（人間の承認後）、このファイルを更新してコミットする（CLAUDE.md）。**このファイルには、今の状態・毎回守る決まり・次にやること・先送りの課題だけを書く**。Phase の途中の記録が長くなったら、完了のときに docs/archive/ に移す
- **新しいチャットで最初に読むところ**：このファイルの全部 → GAME_SPEC.md の冒頭・1章・12章（今の Phase）。ほかは4章の索引から、作業に関わるものだけ読む
- 文中の「2章「…」」「3章「…」」（移したファイルの中や表の中の古い書き方）は、分ける前の章の番号：2章は docs/DECISIONS.md、3章は docs/PROCEDURES.md、5章・6章は docs/archive/HANDOFF_phase6-complete.md

---

## 1. 今の状態

| 項目 | 内容 |
|---|---|
| 完了した Phase | Phase 0〜6（6「仕上げ・公開」は 2026-12-16 承認）、7「AI会話」（2026-12-18、見送りで完了。docs/AI_CONVERSATION.md「Phase 7 の結論」）、8「第2部の前半（第11〜15章）」（2026-12-27 承認。QA_REPORT の記録は docs/archive/QA_REPORT_phase8.md）、**9「第2部の後半（第16〜20章）」（2026-12-30 承認。Antigravity の検証（2026-12-30）はゲーム本体の不具合なし。e2e のスクリプトの不具合 BUG-019・020（Low）を直し、再検証（2026-12-30）で合格。第16〜20章は開発者が iPhone で確かめた。QA_REPORT「Phase 9 完了の記録」）** |
| 今の Phase | **Phase 10「第3部（第21〜26章）」**（2026-12-30 に計画を承認。Q1〜Q10 はすべて推奨の A。決めたことは docs/DECISIONS.md「Phase 10 で決めたこと」）。**区切り0（部屋の模様替えのしくみ）は 2026-12-31 に承認**。**区切り1（第21章）も 2026-12-31 に承認**。**区切り2（第22章）も 2027-01-01 に承認**。**区切り3（第23章）も 2027-01-01 に承認**。**区切り4（第24章）も 2027-01-02 に承認**。**区切り5（第25章）も 2027-01-02 に承認**。**区切り6（第26章）も 2027-01-03 に承認**。これで区切り0〜6 がすべて承認された。次は検証の準備（2章） |
| 公開URL | https://thintaka7-sys.github.io/seoul-life/ （main に push すると GitHub Actions が検査・ビルド・公開する）。検索サイトには載せない（docs/DECISIONS.md）。いま push を止める約束はない（Phase 9 の検証・再検証の間の約束は、完了で外した） |
| 最新のコミット | `git log -1` で確認 |
| 画面に出しているバージョン | タイトル画面に「開発版」の表示はない（Phase 6 の完了のときに消した。e2e phase4 が確かめる）。**版の番号は設定の画面のいちばん下**（「版 2026-12-27・4a9f4dd」の形。最後のコミットの日付と番号。build のときに `vite.config.ts` が git から入れる。手元でコミットしていない変更があると番号に「+」） |
| 仕様書 | GAME_SPEC.md **v2.48**（2027-01-02。v2.48：第26章を入れた・第26章の場所の書き方を教材に合わせた・ふつうのビデオ通話の枠でも立ち絵を出さない。v2.47：第25章を入れた・第25章の釜山への行き方の書き方を教材に合わせた。v2.46：第24章を入れた。v2.45：第23章を入れた・おはなしの scene に screen（テレビの画面）・長い項目の比べる図は縦に並べる。v2.44：第22章を入れた・もらう家具の置き場所の決まりの例外（開発者の指定）。v2.43（2026-12-31）：第21章を入れた・重ね絵の切り出しの直し・家具ごとの消す範囲（6-3）。v2.42（2026-12-30）：第3部（第21〜26章）と Phase 10・6-3「部屋の模様替え」。教材担当の計画 docs/PART3_MATERIALS_PLAN.md。v2.41（2026-12-29）：第20章を入れた・基礎ドリルの一覧の並び（4-9）・図の読みの行の折り返し（4-11）・実績「第2部クリア」。v2.40：第19章を入れた・先生が大田に住む（2-3）・2冊目の絵本を 흥부와 놀부 に。v2.39：乾杯の効果音・規約で認められた音素材（10-4）。v2.38：第18章を入れた・送ったメッセージの読み物。v2.37：映画館の曲・施設の「もう一度遊ぶ」の章分け。v2.36：第17章を入れた。v2.35：第16章を入れた。v2.34：釜山を新しいマップに。v2.33：Phase 9 区切り0。v2.29：12章の Phase 0〜7 は一覧にし、全文は docs/archive/GAME_SPEC_phase0-7.md。v2.30：4-2 のまちがいの選択肢。v2.31：4-3 の文法カードの吹き出し。v2.32：4-2 のまちがいの選択肢どうしの重なり）。第20章までの中身はゲームに入っている（第2部の章がそろった）。第16〜20章は Phase 9。v2.22 からの変更履歴は18章、v2.21 までは docs/archive/GAME_SPEC_CHANGELOG.md |
| 単体テスト | 82ファイル・1355件（すべて成功。2027-01-03。Phase 10 区切り6 のペンライトの直しのあと） |
| ブラウザでの確認 | `scripts/e2e/` の18本（Phase 9 区切り0 で webkit を足した。これだけ開発用の playwright-core を使う。Phase 10 区切り0 で remodel〔布団・カーテン〕を足した）（docs/PROCEDURES.md「ブラウザでの確認」、使い方と件数は `scripts/e2e/README.md`）。**Phase 9 完了のとき（2026-12-30）の結果は下の「Phase 9 完了のときの e2e」**。Phase 9 の間の結果の移り変わりは docs/archive/HANDOFF_phase9-complete.md の1章・2章 |
| QA_REPORT.md | Phase 9 まで、すべての不具合（BUG-001〜020）が再検証OK。Phase 9 の記録（検証結果・再検証結果・Phase 8 と 9 の完了の記録）は docs/archive/QA_REPORT_phase9.md に移した（手順は docs/archive/QA_PHASE9.md・QA_PHASE9_RECHECK.md）。**次の不具合の番号は BUG-021** |
| セーブデータ | **v9**（`seoul-life:save`。`src/storage/saveData.ts`）・設定 **v9**（`seoul-life:settings`）。Phase 8・9 では形を変えていない。形を変えるときは確認を取る（3章） |

**Phase 9 完了のときの e2e**（2026-12-30）：ゲーム本体（src・public など）は、Antigravity が検証した a2c6e65 から変わっていない（そのあとは e2e のスクリプトと文書だけ）。そこで、全部の本を流したのは Antigravity の検証（公開URL a2c6e65。QA_PHASE9.md の (A) 20本。ゲーム本体の不具合なし。落ちた3本は e2e の BUG-019・020）と、直したあとの再検証（公開URL 297684b。phase3 124×2・playthrough --from 10 --to 10 --order reverse 356・--from 20 --to 20 --order reverse 394・--from 1（単独）4650・基本の流れ 28、すべて OK）。完了の作業（記録を移した 510cac7）のあとは、手元の preview で qa-saves 117（qa/phase9-saves）・howto 45（`--commit 510cac7`）・chapters 301・playthrough --from 20（2つの幅）402、すべて OK。単体テスト 1264件・typecheck・lint・build もエラーなし、`content:status --strict` は1002件すべて確認済み。公開URL（510cac7。Actions は success）：howto 45（`--commit 510cac7`。版の番号も OK）・chapters 301、すべて OK。e2e のゆらぎ：howto の「ブラウザの「戻る」：タイトル画面から開いた遊び方を閉じて、タイトル画面に戻る」が1度だけ落ちた（2026-12-30、公開URL 297684b。流し直すと 45/45。詳しい出力は残していない）。また落ちたら scripts/e2e/README.md「ゆらぎの記録」に書く

**中身（第1〜25章）**
- 章：`src/data/chapters/chapters.json`（第1〜26章。第21章は Phase 10 区切り1、第22章は区切り2、第23章は区切り3、第24章は区切り4、第25章は区切り5、第26章は区切り6）、イベント `src/data/events/`（event_001〜133。event_003 は欠番なので計132件）。章ごとの施設・人物・場面の背景は GAME_SPEC 5章・2-3・6-1、第11〜15章の仕組み（服屋は施設にしない・eventOnly の注文・場面の背景の切り替え・すべて終えたときの言葉 `allDoneJa` など）は docs/DECISIONS.md「Phase 8 で決めたこと」、第16章からは「Phase 9 で決めたこと」
- 教材の件数（2027-01-02。第26章を入れた。`src/data/content.test.ts` の「教材の件数」で確かめている）：単語615・文法51・会話97・イベント132・おはなし99・読み物24・リスニング119・コラム26・基礎ドリル30テーマ・章末テスト26・家具71点（カタログ48〔布団・カーテンの4点・第22章の問題集の山・第23章の除湿機・第24章の扇風機と竹夫人・第25章の応援うちわ・第26章のペンライトを含む〕・節目4・物語の中でもらう19〔第21章の布団・カーテン各1・第22章のヨッの缶・第23章の額に入れた成績表・第25章の떡살・第26章の紅葉色のラグを含む〕）・絵本2・選択肢にしない組37・実績27。すべて reviewed: true（`npm run content:status -- --strict` で1280件すべて確認済み（2027-01-02））
- 施設15（自宅・カフェ・コンビニ・本屋・公園・駅は「家の近く」、市場・薬局・ポジャンマチャ・大きなカフェ・病院・映画館は「繁華街」、おばあさんの家・海辺・魚市場は「釜山」）、地区3、人物24（名前と立ち絵があるのは 윤하나・이수진・정민호・한지훈・장서연・서현우・강미옥・오윤재・백준영・이수아・최은정・김동현・박순자・조성민・한별（第23章の練習生）の15人。名札だけは taxi_driver・airport_staff・passerby・receptionist・fish_vendor・bedding_vendor（第21章の布団屋）・exam_staff（第22章の試験の係の人）・restaurant_staff（第24章の参鶏湯の店の人）、声だけは announcement）
- 確認状況の一覧は `npm run content:status`（`--strict` で reviewed: false があれば終了コード 1）

---

## 2. 次にやること

**Phase 10「第3部（第21〜26章）」の途中**。中身と完了条件は GAME_SPEC 12章、教材担当の計画は docs/PART3_MATERIALS_PLAN.md、決めたことは docs/DECISIONS.md「Phase 10 で決めたこと」。

区切り0（部屋の模様替えのしくみ。2026-12-30〜31。**2026-12-31 に承認**）：
- 作ったもの：置き場所「布団」「カーテン」（balance.json の room.slots。kind: cover）、「部屋を飾る」の7番・8番（持ってから出る）、取り込みでの切り出し（元の部屋に合わせた全体の絵 `room_<キー>` から。限界からはみ出したら取り込まない）・小さな絵・家具のかけらの直し、e2e `remodel.mjs`（組み合わせの写真）。手順は docs/PROCEDURES.md「布団・カーテンを足すとき」、教材の形は CONTENT_FORMAT 29-3、絵の決まりは ART_GUIDE 4-22
- 布団・カーテンの絵はまだない。試しの絵（ピンクの水玉の布団・緑の小花のカーテン）は、別の作業場所（git worktree）でだけ使って確かめ、公開には入れていない（計画の Q8）
- 区切り0 の直し（2026-12-31。content-drafts/phase10/REQUEST_p10_kugiri0_fix.md）：新しい布団の上に元の布団のしわが透けた。重ね絵の切り出し（`cutCover`）の、描き替えた所の見つけ方を直した（DECISIONS「Phase 10 で決めたこと」）。家具の切り抜きに残る元の布団のかけら（勉強机・本棚など）は、承認で A に決まった：家具ごとに消す範囲を `roomCut.items.〈キー〉.coverErase` に書く（設定の形は足した。範囲はまだ書いていない）
- 家具ごとの消す範囲（coverErase）は、区切り1 で決めた（下）

区切り1（第21章「部屋の模様替え」。2026-12-31。content-inbox/phase10-ch21。計画を承認：Q1〜Q4 はすべて A。**2026-12-31 に承認**。花びんの第2版の写真を見て、入れたものはこのままで完了）：
- 入れたもの：第21章の教材（イベント event_100〜105・会話 market_008・market_009・home_019・home_020・文法 grammar_041・042・読み物 reading_019・基礎ドリル「前と後」drill_024・聞き分けの組 pair_024 など）、布団3（キルト＝もらう・ピンクの水玉・しま）とカーテン3（水色＝もらう・緑の小花・紺）の絵、場面の背景 `bedding_shop`、名札だけの人物 bedding_vendor。もらう布団・カーテンは event_103 を終えたときに置かれる
- 決めたこと（DECISIONS「Phase 10 で決めたこと」の区切り1）：章の番号の上限 26（Q1）、重ね絵の切り出しを「ずれを許さず小さな差まで拾い、輪郭の中の穴をうめる」に（Q2。透け 1.9〜4.8% → 0.00%。ふつうの家具の切り出しは変えない）、home_019 のハナの表情 troubled → smile（Q3）、値段・レベルは教材のまま（Q4）、家具ごとの消す範囲（coverErase）を7点に（勉強机・灯ろう・月の形のランプ・コーヒーミル・小さな本棚・チェスト・パンダジ）
- 実装中に決めたこと：本文から探す問題の答えが2語以上（reading_019 の「산 후에」）のときは、語を順に押して選び「答える」で答える（人間が決めた。DECISIONS）
- 相談の答え（2026-12-31）：灯ろう・月の形のランプは範囲で消す（最初の見た目でカーテンがふつうの明るさに戻るのはよい）。花びんは C：教材担当が部屋の絵を直した（ART_GUIDE 4-23）。家具ごとの設定 `coverHoles`（花びんだけ。差 8 未満を、囲まれた穴でも透明にする）を足した
- 花びんの直した絵：第1版は白い花の真ん中などまで元の部屋に戻っていたので入れず、第2版（2026-12-31）を取り込んで公開に入れた（DECISIONS。写真は `e2e-output/p10-ch21/flower-vase/`）
- 写真：`e2e-output/p10-ch21/`（重ね絵の拡大 covers/、家具ごとの直す前と後 cover-erase/）、`e2e-output/remodel/`（組み合わせ）
- e2e（手元の preview。2026-12-31）：playthrough --from 21（2つの幅・--shots）374・--from 1（375）2460・remodel 26・webkit --chapters 21 96・figures（grammar_041・042、320・375・1280）1026 のうち 1020（NG 6件は前からの幅320 の札）・chapters 301・phase4 196・screens 79・old-saves 25。単体テスト 1297件・typecheck・lint・build もエラーなし、`content:status --strict` は1046件すべて確認済み。公開URL（c90de58。Actions は success。1〜2分待ってから）：howto 45（`--commit c90de58`）・playthrough --from 21（2つの幅）374・remodel --no-combos 23・phase4 196・chapters 301、すべて OK

区切り2（第22章「TOPIK の試験」。2027-01-01。content-inbox/phase10-ch22。計画を承認：Q1〜Q4 はすべて A。**2027-01-01 に承認**。写真を見て、入れたものはこのままで完了。缶のふた・台・スツールの左の縁の1〜2画素の明るい縁はこのまま、grammar_044 に灰色の地は付けない）：
- 入れたもの：第22章の教材（イベント event_106〜110・会話 home_021・station_007・cafe_023・文法 grammar_043・044・読み物 reading_020〔試験の案内。2語の答え「꺼 주세요」〕・基礎ドリル「長い否定」drill_025・選択肢にしない組 pair_025・026 など）、場面の背景 `exam_room`（event_108 の中だけ。駅のふだんの背景は変えない）、名札だけの人物 exam_staff、家具2（ヨッの缶 furniture_062＝event_107 でもらう・TOPIK の問題集の山 furniture_063＝event_110 のあとカタログで 320・Lv.12。どちらも開発者の指定で窓のそば）
- 決めたこと（DECISIONS「Phase 10 で決めたこと」の区切り2）：もらう家具の置き場所の決まりは残し、開発者が指定した furniture_062 だけをテストの例外に（Q1）、kind のない分かれ道は作りを変えない（Q2。写真で読めたので灰色の地も付けていない）、問題集の山だけ `coverHoles: 8`（Q3。ヨッの缶には付けない）、値段・レベルは案のまま（Q4）。home_021 の間違いの返事2つのハナの表情を troubled → smile（実装中に人間が決めた）
- 開発者が決めたこと（2027-01-01）：第23章から架空の KPOP アイドルの練習生を物語に入れる（PART3_MATERIALS_PLAN 1章。実在の名前・顔・曲などは使わない）
- 写真：`e2e-output/p10-ch22/covers/`（カーテンとの組み合わせと拡大）、`e2e-output/roomshot22/`・`e2e-output/drillshot22/`（一時的なスクリプトで撮った部屋と基本ドリル。スクリプトはコミットしていない）、`e2e-output/playthrough/`（第22章の各段階）、`e2e-output/figures/`（grammar_043・044）
- e2e（手元の preview。2027-01-01）：playthrough --from 22（2つの幅・--shots）346・--from 1（375）2581・remodel 26・webkit --chapters 22 100・figures（grammar_043・044、320・375・1280）1080 のうち 1074（NG 6件は前からの幅320 の札）・chapters 301・phase4 196・screens 79・old-saves 25。単体テスト 1305件・typecheck・lint・build もエラーなし、`content:status --strict` は1088件すべて確認済み、quiz-list.md を作り直した（110か所・選択肢にしない組26）。公開URL（8a8892e。Actions は success。1〜2分待ってから）：howto 45（`--commit 8a8892e`）・playthrough --from 22（2つの幅）346・remodel --no-combos 23・phase4 196・chapters 301、すべて OK
- 次：区切り3（第23章）。教材が届いたら、計画から（計画 → 承認 → 実装 → 報告）

区切り3（第23章「梅雨と合格発表」。2027-01-01。content-inbox/phase10-ch23。計画を承認：Q1〜Q4 はすべて A。**2027-01-01 に承認**。写真を見て、入れたものはこのままで完了。テレビを出している間は立ち絵を出さない変更・比べる図を縦に並べて点線で分ける形も了承）：
- 入れたもの：第23章の教材（イベント event_111〜116・会話 convenience_store_007・home_022・cafe_024・文法 grammar_045・046・読み物 reading_021〔梅雨のお知らせ。「쓰거나」を本文から探す〕・基礎ドリル「天気と季節」drill_026・選択肢にしない組 pair_027〜029 など）、練習生のハンビョル（trainee。立ち絵あり）、場面の背景 `downtown_rain`（event_112 の中だけ）、一枚絵 `pass_toast`、家具2（除湿機 furniture_064＝event_116 のあとカタログで 360・Lv.13。加湿器と同じ床の右手前・額に入れた成績表 furniture_065＝event_116 でもらう。開発者の指定で壁の右）
- 作ったもの：おはなしの scene の `screen`（`"tv"` だけ。`call` と一緒のときだけ）。通話の枠をテレビの画面として出す（帯・文字なし、黒い縁と台）。テレビを出している間は立ち絵を出さない（ハナの顔に重なったため）。比べる図で11文字以上の項目があれば縦に並べる（`COMPARE_STACK`）
- 決めたこと：DECISIONS「Phase 10 で決めたこと」の区切り3
- 写真：`e2e-output/ch23shots/`（テレビの枠 tv-*・先生の通話 call-*・一枚絵 cg-*）、`e2e-output/roomshot23/`（「部屋を飾る」の部屋の絵・除湿機の下の端・額の拡大・組み合わせ16枚）、`e2e-output/p10-ch23/`（立ち絵の3つの表情・比べる図の直す前と後）、`e2e-output/playthrough/`（第23章の各段階・bg-back-*-event_112・hud-done）、`e2e-output/figures/`（grammar_045・046）。一時的なスクリプトはコミットしていない
- e2e（手元の preview。2027-01-01）：playthrough --from 23（2つの幅・--shots）394・--from 1（375）2725・remodel 26・webkit --chapters 23 104・figures（grammar_045・046、320・375・1280）1128 のうち 1122（NG 6件は前からの幅320 の札）・chapters 301・phase4 196・screens 79・old-saves 25。単体テスト 1320件・typecheck・lint・build もエラーなし、`content:status --strict` は1137件すべて確認済み、quiz-list.md を作り直した（115か所・選択肢にしない組29）。公開URL（9d9d85c。Actions は success。1〜2分待ってから）：howto 45（`--commit 9d9d85c`）・playthrough --from 23（2つの幅）394・remodel --no-combos 23・phase4 196・chapters 301、すべて OK
- 次：区切り4（第24章）。教材が届いたら、計画から（計画 → 承認 → 実装 → 報告）

区切り4（第24章「夏の暑さと参鶏湯」。2027-01-01。content-inbox/phase10-ch24。計画を承認：Q1 は A。**2027-01-02 に承認**。写真を見て、入れたものはこのままで完了。e2e の phase4 の経験値を balance.json から計算する直しも了承）：
- 入れたもの：第24章の教材（イベント event_117〜121・会話 cafe_025・market_010・park_007・文法 grammar_047〔パッチムの分かれ道と比べる図〕・048〔言葉の種類の分かれ道〕・読み物 reading_022〔ハナからのメッセージ。「먹을래」を本文から探す〕・基礎ドリル「誘う言い方」drill_027・選択肢にしない組 pair_030〜033 など）、参鶏湯の店の人（restaurant_staff。名札だけ）、場面の背景 `samgyetang_shop`（event_119 の中だけ）・`hangang_night`（event_120 の中だけ）、一枚絵 `samgyetang_table`、家具2（扇風機 furniture_066＝窓のそば・竹夫人 furniture_067＝床の左手前。どちらも event_121 のあとカタログで Lv.14。380・300コイン）。ハンビョル（trainee）は本人として立ち絵で出る（story_089・park_007）
- 作ったもの：新しい仕組みはない（SCENE_BACKGROUNDS に2つ足しただけ）。e2e の phase4 の経験値を、物語とつながる家具のいちばん高い Lv. から計算するようにした
- 決めたこと：DECISIONS「Phase 10 で決めたこと」の区切り4（扇風機とカーテン・竹夫人とラグは直しが要らない〔計画の前に試して、人間が了解〕）
- 写真：`e2e-output/ch24shots/`（参鶏湯の店 shop-*・一枚絵 cg-*・夜の漢江とハンビョル hangang-*・park_007 の3つの表情・終えたあとの市場と公園 market-back-*・park-back-*・会話 conv-375-*・読み物 reading-375-*・文法カード grammar-*・基本ドリル drill-*・HUD hud-done-*）、`e2e-output/roomshot24/`（「部屋を飾る」の部屋の絵・扇風機×カーテン4と頭の拡大・竹夫人×布団4・ラグ7とすきまの拡大・カタログの絵の拡大）、`e2e-output/remodel/combos/furniture_066_fan.png`。一時的なスクリプトはコミットしていない
- e2e（手元の preview。2027-01-01）：playthrough --from 24（2つの幅・--shots）372・--from 1（375）2855・remodel 26・webkit --chapters 24 104・figures（grammar_047・048、320・375・1280）1188 のうち 1182（NG 6件は前からの幅320 の札）・chapters 301・phase4 196・screens 79・old-saves 25。単体テスト 1329件・typecheck・lint・build もエラーなし、`content:status --strict` は1186件すべて確認済み、quiz-list.md を作り直した（120か所・選択肢にしない組33）。公開URL（4a33397。Actions は success。1〜2分待ってから）：howto 45（`--commit 4a33397`）・playthrough --from 24（2つの幅）372・remodel --no-combos 23・phase4 196・chapters 301、すべて OK
- 次：区切り5（第25章）。教材が届いたら、計画から（計画 → 承認 → 実装 → 報告）

区切り5（第25章「釜山で秋夕」。2027-01-02。content-inbox/phase10-ch25。計画を承認：Q1〜Q4 はすべて A。**2027-01-02 に承認**。写真を見て、入れたものはこのままで完了。承認の前に、教材の直し〔story_095 で、背景を KTX にする前におばあさんの立ち絵を消す。content-inbox/phase10-ch25-fix〕を入れ、KTX とソウルの家の写真を撮り直した）：
- 入れたもの：第25章の教材（イベント event_122〜127・会話 cafe_026・grandma_house_004・busan_beach_002・文法 grammar_049〔比べる図と変化の段階の図〕・050〔比べる図と表の図〕・読み物 reading_023〔ハナのメモ。「빚어요」を本文から探す〕・基礎ドリル「秋夕の言葉」drill_028・選択肢にしない組 pair_034〜037 など）、一枚絵 `songpyeon_table`、家具2（떡살 furniture_068＝event_127 でもらう。開発者の指定で壁の左・ハンビョルの応援うちわ furniture_069＝壁の右。event_127 のあとカタログで 260・Lv.15）。新しい人物・施設・場面の背景はない。ソウル駅の event_124 のおはなしで KTX に切り替えて釜山の地区へ（第15章と同じ形）、海辺の event_126 の中で背景をおばあさんの家に切り替えて、テレビの枠で決勝を見る（story_094）、帰りは story_095 の中で KTX → ソウルの家
- 作ったもの：新しい仕組みはない。e2e の playthrough の「声だけの話者の台詞では人影を出さない」の確かめから、テレビ・通話の枠の中の絵を除いた（story_094 で、テレビにハンビョルが映っている間に放送が話すため。ゲームは決まりどおり）
- 決めたこと：DECISIONS「Phase 10 で決めたこと」の区切り5（第25章は第3部の最後の章ではない・떡살は壁の左・応援うちわは 260・Lv.15・GAME_SPEC 5章の釜山への行き方の書き方）
- 写真：`e2e-output/ch25shots/`（ソウル駅と KTX station-*・ktx-*-story_092、釜山のマップ map-*-busan-event_125・ソウルのマップの釜山に「● 目標」map-*-seoul-after-event_124、一枚絵 cg-*、決勝の夜 final-*-1〜5〔テレビの前のおばあさん・テレビの放送・テレビのハンビョル・閉じたあとのおばあさん・ハナ〕、終えたあとの海辺 beach-back-*、帰りの KTX と家 ktx-*-story_095・home-*、章を終えたあとのソウルのマップ map-*-done-seoul、会話 conv-375-*・読み物 reading-375-*・文法カード grammar-*・基本ドリル drill-*・章の終わり chapter-end-*・HUD hud-done-*）、`e2e-output/roomshot25/`（「部屋を飾る」の部屋の絵・떡살×カーテン4とひもの拡大・×布団4・うちわ×カーテン4と拡大・×窓のそばの家具15・カタログの絵の拡大）、`e2e-output/remodel/combos/furniture_068_tteoksal.png`・`furniture_069_cheer_fan.png`。一時的なスクリプトはコミットしていない
- e2e（手元の preview。2027-01-02）：playthrough --from 25（2つの幅・--shots）410・--from 1（375）3002・remodel 26・webkit --chapters 25 106・figures（grammar_049・050、320・375・1280）1248 のうち 1242（NG 6件は前からの幅320 の札）・chapters 301・phase4 196・screens 79・old-saves 25。単体テスト 1338件・typecheck・lint・build もエラーなし、`content:status --strict` は1237件すべて確認済み、quiz-list.md を作り直した（126か所・選択肢にしない組37）。公開URL（659e99b。Actions は success。1〜2分待ってから）：howto 45（`--commit 659e99b`）・playthrough --from 25（2つの幅）410・remodel --no-combos 23・phase4 196・chapters 301、すべて OK
- 承認のときの直し（2027-01-02）：story_095 の背景 ktx の段の直前に `{"type": "scene", "character": null}` を1つ足した教材に置きかえた（教材担当の見落とし。韓国語・日本語は変えていない）。単体テストに、story_095 を進めて KTX とソウルの家でおばあさんの立ち絵を出さないことの確かめを足した（1339件）。写真 `e2e-output/ch25shots/ktx-{375,1280}-story_095.png`・`home-{375,1280}-story_095.png` を撮り直した（ch25shots 30/30）。playthrough --from 25（2つの幅）410。公開URL（28f31f5。Actions は success）：howto 45（`--commit 28f31f5`）・playthrough --from 25（2つの幅）410、すべて OK

区切り6（第26章「韓国生活1年」。2027-01-02。content-inbox/phase10-ch26 と直しの phase10-ch26-fix。計画を承認：Q1〜Q5 はすべて A。**2027-01-03 に承認**。ペンライトの天板の直し〔下〕の写真を見て、入れたものはこのままで完了）：
- 入れたもの：第26章の教材（イベント event_128〜133・会話 cafe_027・market_011・home_023・home_024・文法 grammar_051〔比べる図と表の図〕・読み物 reading_024〔主人公の日記。「소중해요」を本文から探す〕・基礎ドリル「〜みたいです」drill_029・「第3部のまとめ」drill_030 など）、一枚絵 `cake_toast`、家具2（紅葉色のラグ furniture_070＝event_131 でもらう。ラグの場所・ハンビョルのペンライト furniture_071＝窓のそば。event_133 のあとカタログで 320・Lv.16）、実績「初級クリア」（achievement_027。第26章をクリアする・120コイン。一覧のいちばん下）。新しい人物・施設・場面の背景はない。第3部の物語と初級を閉じた（新しい画面は作らない。すべて終えたときの言葉は続きの章を約束しない）
- 作ったもの：おはなしで、ふつうのビデオ通話の枠を出している間も、テレビの枠と同じく立ち絵を出さない（`StoryStep.tsx`。Q1 の A。story_098 で、ハナの立ち絵の顔におばあさんの通話の枠が重なったため）。ペンライトの絵の切り出しに家具ごとの設定 `fill`（星・持ち手・台の脚）。e2e の playthrough に「通話・テレビの枠を出している間は立ち絵を出さない」の確かめ、もらう家具の知らせの写真（`--shots`）を足し、レベルの数え方をゲームと同じにした（表の先の Lv.16 を Lv.15 と数えていた。ゲームは正しい）
- 決めたこと：DECISIONS「Phase 10 で決めたこと」の区切り6（通話の枠でも立ち絵を出さない・home_024 の教材の直し・GAME_SPEC 5章の場所の書き方・event_131 の前にスジンが立つ・ペンライトは 320・Lv.16・実績「初級クリア」・ペンライトの fill・e2e のレベルの数え方）
- 写真：`e2e-output/ch26shots/`（おはなし s096-*〔先生の通話・ハナのメッセージ〕・s097-*〔ハナ〕・s098-*-1〜6〔一枚絵・テレビの前のハナ・テレビのハンビョル・テレビのあとのハナ・おばあさんの通話・通話のあとのハナ〕・s099-*〔先生の通話・最後のナレーション〕、基本ドリル drill-*、実績の一覧 achievements-*、playthrough から写した会話 conv-375-*・日記 reading-375-*・文法カード grammar-*・もらった知らせ gift-*・章の終わり chapter-end-*・HUD hud-done-*）、`e2e-output/roomshot26/`（「部屋を飾る」の部屋の絵・ペンライト×カーテン4と天板の左の拡大・ラグ×カーテン4・×布団4・ふさの拡大）、`e2e-output/remodel/combos/furniture_070_autumn_rug.png`・`furniture_071_penlight.png`。一時的なスクリプトはコミットしていない
- e2e（手元の preview。2027-01-02）：playthrough --from 26（2つの幅・--shots）394・--from 1（375）3187（ペンライトは event_133 を終えてすぐ買える。Lv.16・経験値 7359）・remodel 26・webkit --chapters 26 94・figures（grammar_051、320・375・1280）1278 のうち 1272（NG 6件は前からの幅320 の札）・chapters 301・phase4 196・screens 79・old-saves 25。単体テスト 1352件・typecheck・lint・build もエラーなし、`content:status --strict` は1280件すべて確認済み、quiz-list.md を作り直した（132か所・選択肢にしない組37）。公開URL（3f8526c。Actions は success。1〜2分待ってから）：howto 45（`--commit 3f8526c`）・playthrough --from 26（2つの幅）394・remodel --no-combos 23・phase4 196・chapters 301、すべて OK
- 報告のあとの直し（2027-01-03。ペンライトの天板の左）：水色・紺のカーテンで、天板の左の縁の線が消えてふちがぎざぎざになり、天板の厚みの左下にカーテンの色のくぼみが出た。原因は、教材担当の絵で厚みの左下が元のカーテンのまま残っていたことと、白いカーテンの上では白い天板が元の部屋とほぼ同じ色のため、切り出しとカーテンのかけらの直しで縁が削られ、灰色の縁の線が「影」の層に回ったこと。教材担当が作り直した部屋の絵（assets-inbox/room_penlight.jpeg）を入れ、家具ごとの設定 `fill` に多角形を書けるようにして（中はすべて家具。かけらの直しでも削らない。DECISIONS の「透けの直し（roomCut.items の fill）」）、ペンライトに天板の多角形（ART_GUIDE 4-28）を足した。光の層は 34画素になって出なくなった（`penlight_glow.webp` を消した）。写真 `e2e-output/roomshot26/penlight-curtains-1280.png`・`penlight-curtains-zoom-1280.png`（拡大は3倍の細かさで撮り直した）。単体テスト 1355件・typecheck・lint・build もエラーなし、remodel 26・phase4 196。公開URL（c9eadaa。Actions は success）：howto 45（`--commit c9eadaa`）・remodel --no-combos 23・phase4 196、すべて OK
- 承認（2027-01-03）：天板の拡大（3倍）・部屋全体・組み合わせの写真で、4つのカーテンとも縁の線が切れず、くぼみ・かけらがないことを見てもらった。`fill` の多角形・かけらの直しで削らないこと・`penlight_glow.webp` を消したことも、それでよい
- 次：Phase 10 の検証の準備（Phase 9 と同じ形で、手順書 QA_PHASE10.md・セーブデータ qa/phase10-saves/・QA_GUIDE。2027-01-03 に依頼があった。計画は省いてよい。**検証の間は push しない**〔人間が「検証が終わった」と伝えるまで〕）

Phase 9 で入れたもの（くわしくは docs/archive/HANDOFF_phase9-complete.md の2章、決めたことは docs/DECISIONS.md「Phase 9 で決めたこと」）：第16〜20章（釜山の地区〔おばあさんの家・海辺・魚市場〕・映画館・家に友達を招く・先生に会う・桜の公園）、ハナのおばあさん・映画館の人の立ち絵、場面の背景 `cherry_park`、2冊目の絵本「흥부와 놀부」、図の種類「表」、図の読みの行の折り返し、基礎ドリルの一覧の並び、実績「第2部クリア」、家具10点、WebKit の e2e。第20章で第2部の物語を閉じた。

次の Phase を始めるときに見ておくこと：
- 要実機確認で、まだ確かめていないもの（前の Phase からの残り。5章の「ほかに覚えておくこと」と QA_REPORT「Phase 9 完了の記録」）。
- 先送りの課題（5章）。Phase 9 の検証の改善提案（手順書の「尊敬の言葉」の図の書き方）は、次の検証の手順書を作るときに使う。
- 次の検証の手順書は docs/archive/QA_PHASE9.md を見本にする。直した不具合の再検証は、検証の手順書を書き換えず、docs/archive/QA_PHASE9_RECHECK.md のような短い手順書を別に作る。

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
- Phase 5 の検証（2026-12-11）の間は、公開URLの版を変えないため、Claude Code は main に push しなかった（人間との約束。Phase 5 の完了（2026-12-12）で外した）。Phase 6 の検証（2026-12-15〜16）・Phase 8 の検証（2026-12-26〜27）・Phase 9 の検証と再検証（2026-12-30）の間も同じ約束をした。Phase 8 では検証が終わったと人間が伝えたときに外した。**Phase 9 では、検証が終わったあと人間の指示で直しを push し、再検証の間はまた push しなかった。完了（2026-12-30）で外した**。次の検証で同じ約束をするかは、そのとき人間と決める。
- 終わった Phase の検証の記録は、Phase の完了のときに docs/archive/ に移す（中身はそのまま。書き換えない）。Phase 0〜6 は QA_REPORT_phase0-6.md、Phase 8 は QA_REPORT_phase8.md（手順は QA_PHASE8.md）、Phase 9 は QA_REPORT_phase9.md（手順は QA_PHASE9.md・再検証は QA_PHASE9_RECHECK.md）。QA_REPORT.md には、重大度の基準・状態の流れ・検証記録の表・これまでの記録・要実機確認・改善提案・最後の完了の記録を残し、次の検証の結果はその後ろに書いてもらう。**次の不具合の番号は BUG-021**。
- 開発者が iPhone で見つけた不具合は、Claude Code が QA_REPORT に BUG-n として書く（BUG-010・BUG-018 の形。「発見：開発者のスマホでの確認（日付、iPhone 13・Safari）。Claude Code が記録」）。再検証は開発者の iPhone で、結果も Claude Code が書く。

### 技術
- 追加したパッケージ：es-hangul（ハングルの組み立て、Phase 1）、sharp（画像の加工。開発用のみ、Phase 1.5）、vite-plugin-pwa（PWA。開発用のみ、Phase 4）。ほかは追加していない（音声認識の型は `src/audio/recognition.ts` で自前で定義。Phase 5 でも足していない）。追加するときは必ず確認を取る。BGM の加工の ffmpeg はパッケージではなく、PC に入っているものを使う。
- ハングルの音節の分解・組み立ては `src/learning/hangul/jamo.ts`。小テストとリスニングの問題は乱数を引数で受け取り、テストでは種を固定する。
- lint は oxlint（`--deny-warnings`）。`src/game`・`src/learning`・`src/data`・`src/storage` から画面（components・pages・app）を読み込むと lint でエラーになる。
- TypeScript 7 は `noUncheckedIndexedAccess` あり。`scripts/` は Node 24 で `.ts` を直接動かす（import には `.ts` の拡張子を付ける）。
- 元の画像（PNG・JPEG）と元の音は git に入れない。加工した WebP・MP3 と一覧（manifest.json・audio.json）だけをコミットする。
- 教材データに問題があると、そのデータだけ除外してゲームは動き続ける（タイトル画面に件数が出る。開発時のみ）。
- Service Worker は Phase 4 の PWA で入れた（vite-plugin-pwa）。新しい版の切り替え方と保存のしかたは、2章「PWA：新しい版の切り替えと保存」。

### 区切りの進め方（Phase 5・6・8・9 で使った形）
1. 教材担当が `content-inbox/phase5-chN/` に、`src/data/` と同じフォルダの形で教材を置く（ChatGPT の確認済み・reviewed: true）。人間が依頼文（ファイルの一覧・件数・新しく要るもの・遊び通して確かめること）を送ってくる。直しは `phase5-chN-fix` のような別のフォルダで届く。
2. **計画**を出す（作る物・作らない物・変えるファイル・テスト・Q1, Q2…の不明点と推奨案）。承認の返事が来るまで `src/` を変えない。
3. 計画の前に、**別の worktree で先に検証する**（教材を src に入れて validate・typecheck・test を流し、足りない登録（施設・人物・背景・図・効果音のID など）を洗い出して計画に書くため）。作業ツリーの src は承認まで変えない。手順と注意（worktree の作り方・node_modules のつなぎ方・片づけ・`npm run assets` を試したときの cache）は docs/PROCEDURES.md「教材を別の worktree で先に確かめる」。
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
- 改行（CRLF）とスクリプトの書き方の注意は docs/PROCEDURES.md「Windows での作業の注意」。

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
| 復習・練習・聞き分け・小テスト・ノート | docs/DECISIONS.md「復習と練習」「答えた後の見せ方」「聞き分け」「Phase 6 で決めたこと」「Phase 9 の前の見直しで決めたこと」（まちがいの選択肢の近さ）、`npm run quiz:list` |
| 自宅・家具・成長・実績 | docs/DECISIONS.md「成長と自宅」「Phase 10 で決めたこと」（布団・カーテン）、CONTENT_FORMAT 29-2（第16章からのもらう家具）・29-3（布団・カーテン）、docs/PROCEDURES.md「家具を足すとき」「布団・カーテンを足すとき」、ART_GUIDE 4-22、e2e `remodel.mjs`、docs/PHASE4_HOME_PLAN.md（部屋の絵からの家具の切り出し。コードのコメントが指している） |
| 第4〜10章の仕組み（地区・絵本・一枚絵・好きな順に訪ねるイベントなど） | docs/DECISIONS.md「Phase 5 で決めたこと」 |
| 文法カード・図（分かれ道・変化の段階・比べる図・札つきの絵・吹き出しの形・表） | docs/CONTENT_FORMAT.md 7章・22章（22-1 吹き出しの形）・23章（23-6 表）、docs/DECISIONS.md「Phase 8 で決めたこと」「Phase 9 の前の見直しで決めたこと」「Phase 9 で決めたこと」（読みの行の折り返し） |
| 絵（立ち絵・背景・図・マップ） | docs/ART_GUIDE.md、docs/PROCEDURES.md「画像の取り込み」「人物・施設・図の絵のIDを足すとき」「背景IDの追加のしかた」 |
| PWA・新しい版の切り替え | docs/DECISIONS.md「PWA：新しい版の切り替えと保存」 |
| セーブデータ・設定の形を変える | docs/PROCEDURES.md「セーブデータの移行」 |
| e2e（ブラウザでの確認） | docs/PROCEDURES.md「ブラウザでの確認」、scripts/e2e/README.md |
| Antigravity の検証の準備 | QA_GUIDE.md。前回の手順 docs/archive/QA_PHASE9.md（次の手順書の形の見本）と再検証の手順 docs/archive/QA_PHASE9_RECHECK.md、検証用のセーブデータ qa/phase9-saves/（作り方は `scripts/e2e/save-points.mjs` と docs/DECISIONS.md「Phase 9 で決めたこと」の区切り5 の Q4・「Phase 9 の検証と承認」）。その前は docs/archive/QA_PHASE8.md・qa/phase8-saves/、docs/archive/QA_PHASE6.md・qa/phase6-saves/ |
| 第3部（Phase 10） | GAME_SPEC 5章（第21〜26章）・6-3・12章、docs/PART3_MATERIALS_PLAN.md（教材担当の計画）、docs/DECISIONS.md「Phase 10 で決めたこと」 |
| 第2部（Phase 8・9） | GAME_SPEC 5章（第11〜20章）・2-3・6-1・12章、docs/PART2_MATERIALS_PLAN.md（教材担当の計画）、docs/DECISIONS.md「Phase 8 で決めたこと」（施設ID・場面の背景・注文・図・すべて終えたときの言葉など）「Phase 9 で決めたこと」（釜山の地区・映画館・表の図・先生が場面に立つ・図の読みの行・実績「第2部クリア」など） |
| AI会話（Phase 7。見送り） | docs/AI_CONVERSATION.md（「Phase 7 の結論」に不採用の理由と「次に試すなら」）、GAME_SPEC 12章。評価を流し直すときは docs/ai-eval/README.md（スクリプトは scripts/ai-eval/。`npm run ai:eval`・`ai:report`・`ai:try`。キーは `.env.local` の GEMINI_API_KEY。git に入らない）。区切り0 の経緯と、採用した場合の区切り1 の方向は docs/archive/HANDOFF_phase7-complete.md |
| 経緯・前の Phase の記録・計画・変更履歴 | docs/archive/（README.md に一覧） |

---

## 5. 先送りにした課題

| 課題 | 今の動き | いつ決めるか |
|---|---|---|
| 家の画面（施設の画面）で、壁の高い所の家具（額など）と床の手前の家具（除湿機など）が、上のパネルと下のメニューに隠れる（2027-01-01、Phase 10 区切り3 の写真で見つけた。前からの作りで、ほかの家具も同じ） | 変えていない。部屋の絵の全体は「部屋を飾る」の画面で見える | 開発者が気になると言ったとき、または第3部が終わったとき |
| e2e のゆらぎ（たまに落ちて、単独で流し直すと通るもの） | これまでの6件（screens・note の止まり、phase3 の1件欠け、44px、phase4 のラグの印、phase2 のハングルの音、ページが勝手に見えなくなる）は scripts/e2e/README.md「ゆらぎの記録」に移した（2026-12-27。文はそのまま） | また起きたら、その表に書き足し、表の「いつ決めるか」のとおりにする |
| 検証の手順書の「尊敬の言葉」のドリルの図の書き方（Antigravity の Phase 9 検証の改善提案。docs/archive/QA_REPORT_phase9.md「Phase 9 検証結果」7章） | docs/archive/QA_PHASE9.md の B8 の手順2 に「「尊敬の言葉」は表の図が出る」とあるが、教材 `src/data/drills/honorific.json` の `notes` のとおり、このドリルには図がない（特別な言葉の表は grammar_032 の吹き出しにある）。画面も説明の文だけで、ゲームと教材は決まりどおり。手順書の書きまちがい。QA_PHASE9.md は検証に使った手順書なので書き換えていない | 次の Phase の検証の手順書を作るときに、ドリルの図の有無を教材（`figures`・`notes`）から書き写す |
| 幅320 で、札を重ねた絵の図の札が重なる・絵からはみ出す（2026-12-27、BUG-018 の直しで e2e figures を `--widths 320,375,1280` で流して見つけた） | 6件：grammar_011 の位置の絵（앞／왼쪽・뒤／왼쪽の重なり、옆・안・밖・오른쪽 のはみ出し）、drill_009 の位置の絵（뒤／왼쪽、오른쪽 のはみ出し）、drill_012 の体の絵（팔／손）、drill_013 の色の絵（빨간색／파란색）。幅375・1280 では重ならない（figures の決まりの幅）。札の位置は教材の値（%）で、絵が小さくなると札の文字の大きさは変わらないため | **開発者の判断でそのまま**（2026-12-27、Phase 8 の完了のとき）。幅320 の端末で困ると言われたら、札の文字を小さくする・教材の札の位置を直す などを考える |
| 初めて開いたときの表示の速さ | **直した（Phase 6 区切り3。A と B）**：`index.html` に読み込み中の画面（題・副題・「読み込み中…」。2秒たっても読み込み中なら「はじめて開くときは、少し時間がかかります」）を直接書き、真っ白の時間をなくした。タイトルのマップは小さい絵（約50KB）を先に出し、元の絵が読めたら重ねる。ゲーム本体（1.57MB。圧縮 0.39MB）を一度に読み、起動のときに教材を検査するのは変えていない（C・D は入れなかった）。前と後の数字は5章 | もっと速くしたくなったら、区切り0 の報告の C（タイトル画面だけ先に読む）・D（公開の版では起動のときに教材を検査しない） |
| 家具・アイテムの種類 | アイテムは家具だけ（部屋の6か所）。Phase 5 でも、章ごとに家具を2点ずつ足している（PHASE5_MATERIALS_PLAN の家具の表）。衣装・小物は作っていない（GAME_SPEC 7-3・15章） | 人間が依頼したら |
| 飛行機の音 | 使える素材がなく、空港のおはなしでは鳴らさない | 素材が見つかったら |
| ページを開いた最初からマナーモードで鳴る件（2026-11-25） | 再現せず。起動時の処理は変えていない | また起きたら `?debug=audio` の記録をもらって決める |
| 書く問題の違う文字の印の細かさ | 音節ごと | 困るという声があれば、字母ごとの印を提案する |
| 途中まで進めたセーブデータの扱い | 教材が差し替わると、途中のイベントは「同じ番号の段階」から再開する（範囲外なら最後の段階） | 教材の差し替えで困ったら提案する（セーブデータに教材の版を持たせる案。形式の変更なので要確認） |
| カフェの背景のコーヒーミルの模様 | 文字のように見える模様がある（Antigravity の検証では「文字状の破綻なし」） | 画像を作り直すときに一緒に直す |
| 主人公の名前をハングルで書くおまけ | 作らない（GAME_SPEC 15章の候補） | 将来 |
| クマのぬいぐるみの頭の右の縁に、冷蔵庫の線がごく細く切り出されて残っている | 部屋の同じ線の上に重なるので、組み合わせの写真では見えない | 気になると言われたら fill か絵の作り直し |
| クマのぬいぐるみの大きさ | 目安の範囲より大きい（取り込みの知らせ）。床の右手前の限界を y 60% に広げて取り込んだ | iPhone で不自然なら、絵を作り直す |
| 体の図の札の位置（幅1280） | 幅375で矢印が部分を指すように合わせ、1280 でも外れないように少し動かした。1280 では矢印の先の位置が少し違う。顔の図（face）は 2026-12-09 に両方の幅で確かめた（입 の y を 85.5 → 85 に直した） | 気になると言われたら |
| ポジャンマチャの曲 | 市場の曲（market）を使い回す（区切り7 の Q1 の A）。魚市場（第16章）は、Phase 9 区切り2 で、市場の曲のはじめの調理の音を切った版（fish_market）にした | 開発者が夜の屋台の曲を作りたくなったら差し替える |
| 幅320 で時計の図が2つ続くとき（第8章 event_030） | 時計の図（幅226px）が2つ横に入らず、縦に並ぶ。Phase 6 区切り3 で playthrough を幅320 で全章流して気づいた（e2e の「横に並ぶ」の確かめは幅375 以上を前提に書いてあり、1件 NG。ゲームの作りは変えていない） | 幅320 の端末で困ると言われたら、時計を小さくして並べるか決める（それまで e2e の幅320 は第1章だけ `--to 1` で流す） |

ほかに覚えておくこと（iPhone での確かめの記録は docs/archive/HANDOFF_phase6-complete.md 4章、Phase 8 は docs/archive/QA_REPORT_phase9.md の「Phase 8 完了の記録」、Phase 9 は QA_REPORT の「Phase 9 完了の記録」）：
- **Phase 5 で、iPhone での確認の結果をまだ受け取っていないもの**：机の脚・いすの背もたれの直し（4c2ba4d）のあと、アルバムで見返すおはなしの曲（7dfd915）。
- Phase 5 の要実機確認で、まだ確かめていないもの（docs/archive/QA_REPORT_phase0-6.md の「Phase 5 完了の記録」）：「話す」で答える（第5章のタメ口の会話・第10章の自由会話・注文）、本屋・駅・公園・コンビニの曲と絵本の曲（確かめた記録がない）、iPhone でのマップの地区の切り替え。家具の置き場所のタッチ操作と、新しい会話の「話す」は、Phase 8 で開発者が第11〜15章で確かめた（2026-12-27）。第16〜20章の新しい会話の「話す」も、Phase 9 で開発者が確かめた（2026-12-30）。
- Phase 6 で、iPhone で確かめていないもの：曲を素早く切り替えたときの音の聞こえ方（BUG-015 の直しのあと。QA_REPORT「Phase 6 完了の記録」）。
- 未確認のまま：「動きを減らす」がオンの端末での演出の初期値、音声認識のないブラウザ（Firefox など）でマイクと「話す」が出ないこと（単体テストだけ）、iPhone 実機での `?debug=audio` の欄の見え方、iPhone でホーム画面に追加したアプリとして起動したときの新しい版の切り替え。
- **Android の実機は確かめない**（知り合いに Android の人はいない。2026-12-13、PHASE6_PLAN の Q6）。要実機確認の一覧から外した（QA_GUIDE の「実機確認が必要な項目」も iPhone だけにした）。QA_REPORT の過去の記録にある Android の行は変えていない。Android の「戻る」の作り（2章の `useBrowserBack`）はそのまま残す。
