# 引き継ぎメモ（docs/HANDOFF.md）

新しいチャットの Claude Code が、これを読めば続きから作業できるようにするためのメモです。
仕様書（GAME_SPEC.md）・CLAUDE.md・docs/CONTENT_FORMAT.md に書いてあることは繰り返しません。

- 最終更新：2026-12-28（**Phase 9 区切り3 を終えた**（第18章「家に友達を招く」・主人公が送ったメッセージの読み物・乾杯の効果音 toast。2026-12-28 に開発者が承認）。その前に **区切り2 のあとの直し・開発者が承認**（ポップコーンの機械の部屋の絵・映画館の曲・施設の「もう一度遊ぶ」の章分け）。その前に **区切り2**（第17章「映画館でなくし物」・映画館・魚市場の曲・G열 の扱い。開発者が承認）。その前に区切り1（第16章「釜山でお正月」・釜山の地区・マップの札を絵の内側に収める）。その前に区切り0（表の図・WebKit の e2e・キーと決め）と、釜山を新しいマップにする計画（GAME_SPEC v2.34）、Phase 9 の前の見直し）
- 更新のきまり：Phase が完了したら（人間の承認後）、このファイルを更新してコミットする（CLAUDE.md）。**このファイルには、今の状態・毎回守る決まり・次にやること・先送りの課題だけを書く**。Phase の途中の記録が長くなったら、完了のときに docs/archive/ に移す
- **新しいチャットで最初に読むところ**：このファイルの全部 → GAME_SPEC.md の冒頭・1章・12章（今の Phase）。ほかは4章の索引から、作業に関わるものだけ読む
- 文中の「2章「…」」「3章「…」」（移したファイルの中や表の中の古い書き方）は、分ける前の章の番号：2章は docs/DECISIONS.md、3章は docs/PROCEDURES.md、5章・6章は docs/archive/HANDOFF_phase6-complete.md

---

## 1. 今の状態

| 項目 | 内容 |
|---|---|
| 完了した Phase | Phase 0〜6（6「仕上げ・公開」は 2026-12-16 承認）、7「AI会話」（2026-12-18、見送りで完了。docs/AI_CONVERSATION.md「Phase 7 の結論」）、**8「第2部の前半（第11〜15章）」（2026-12-27 承認。Antigravity の検証（2026-12-26）は合格・不具合なし。そのあと開発者が iPhone で見つけた BUG-018（文法カードの題が Safari ではみ出す）を直し、ベルの効果音を作り直して、開発者が iPhone で確かめた。QA_REPORT「Phase 8 完了の記録」）** |
| 今の Phase | **Phase 9「第2部の後半（第16〜20章）」**。区切り0（準備）・区切り1（第16章）・区切り2（第17章）・区切り3（第18章。2026-12-28 承認）を終えた。**第19章（先生に会う）の教材と絵を待つ**（2章） |
| 公開URL | https://thintaka7-sys.github.io/seoul-life/ （main に push すると GitHub Actions が検査・ビルド・公開する）。検索サイトには載せない（docs/DECISIONS.md）。いま push を止める約束はない |
| 最新のコミット | `git log -1` で確認 |
| 画面に出しているバージョン | タイトル画面に「開発版」の表示はない（Phase 6 の完了のときに消した。e2e phase4 が確かめる）。**版の番号は設定の画面のいちばん下**（「版 2026-12-27・4a9f4dd」の形。最後のコミットの日付と番号。build のときに `vite.config.ts` が git から入れる。手元でコミットしていない変更があると番号に「+」） |
| 仕様書 | GAME_SPEC.md **v2.39**（2026-12-28。v2.39：乾杯の効果音・規約で認められた音素材（10-4）。v2.38：第18章を入れた・送ったメッセージの読み物。v2.37：映画館の曲・施設の「もう一度遊ぶ」の章分け。v2.36：第17章を入れた。v2.35：第16章を入れた。v2.34：釜山を新しいマップに。v2.33：Phase 9 区切り0。v2.29：12章の Phase 0〜7 は一覧にし、全文は docs/archive/GAME_SPEC_phase0-7.md。v2.30：4-2 のまちがいの選択肢。v2.31：4-3 の文法カードの吹き出し。v2.32：4-2 のまちがいの選択肢どうしの重なり）。第17章までの中身はゲームに入っている。第16〜20章は Phase 9。v2.22 からの変更履歴は18章、v2.21 までは docs/archive/GAME_SPEC_CHANGELOG.md |
| 単体テスト | 80ファイル・1234件（すべて成功。2026-12-28。Phase 9 区切り3 の乾杯の効果音） |
| ブラウザでの確認 | `scripts/e2e/` の17本（Phase 9 区切り0 で webkit を足した。これだけ開発用の playwright-core を使う）（docs/PROCEDURES.md「ブラウザでの確認」、使い方と件数は `scripts/e2e/README.md`）。**Phase 8 完了のとき（2026-12-27）の結果は下の「Phase 8 完了のときの e2e」**。Phase 8 の間の結果の移り変わりは docs/archive/HANDOFF_phase8-complete.md の1章 |
| QA_REPORT.md | Phase 8 まで、すべての不具合（BUG-001〜018）が再検証OK。Phase 8 の記録は docs/archive/QA_REPORT_phase8.md に移した。**次の不具合の番号は BUG-019** |
| セーブデータ | **v9**（`seoul-life:save`。`src/storage/saveData.ts`）・設定 **v9**（`seoul-life:settings`）。Phase 8 では形を変えていない。形を変えるときは確認を取る（3章） |

**Phase 9 区切り3 の e2e**（2026-12-28。手元の preview、a46918a の build と e2e の直し）：playthrough --from 18（2つの幅）364・--from 1（2つの幅）4022、webkit（全部の章のカードとマップ。幅320・375）922、figures（`--grammar grammar_036,grammar_037 --widths 320,375,1280`）786/792（NG の6件は、前から先送りにしている幅320 の札を重ねた絵の図（5章の表）。grammar_036・037 は OK）。公開URL（cbaf04b。Actions は success。家具・一枚絵の絵は手元と同じファイル）：playthrough --from 17（2つの幅）594・webkit --chapters 18（カードとマップ）94、すべて OK

**Phase 9 区切り2 のあとの直しの e2e**（2026-12-28。手元の preview、9889880 の build）：playthrough --from 17（2つの幅。「もう一度遊ぶ」の確かめを足した）332、webkit --chapters 17 で 92、すべて OK。公開URL（c6a61d7。Actions は success。映画館の曲・機械の絵は手元と同じファイル）：playthrough --from 17（2つの幅）332、すべて OK（映画館で bgm_cinema が流れることも確かめた）

**Phase 9 区切り2 のあとの e2e**（2026-12-28。手元の preview、9fa0f58 の build。1本ずつ）：playthrough --from 17（2つの幅）304・--from 1（2つの幅）3734、figures（`--grammar grammar_033,grammar_034,grammar_035`）492、webkit（全部の章のカードとマップ。幅320・375）880。すべて OK。公開URL（1a4e23d）：playthrough --from 16（2つの幅）586・webkit --chapters 17（カードとマップ）92、すべて OK

**Phase 9 区切り1 のあとの e2e**（2026-12-28。手元の preview、983d4f3 の build。1本ずつ）：playthrough --from 1（2つの幅）3502・--from 16（2つの幅）350、webkit（全部の章のカードとマップ。幅320・375）834、figures 460。すべて OK。公開URL（6f3797d）：playthrough --from 15（2つの幅）608・webkit --chapters 16（カードとマップ）94、すべて OK

**見直しの区切り2 のあとの e2e**（2026-12-27。手元の preview、8dcc2a9 の build。1本ずつ）：figures 420（11枚の吹き出しの数・見出し・吹き出しごとの図を幅375・1280 で）・chapters 301・phase25 251・phase26 108・note 133・screens 79・playthrough --from 10 で 1624・--from 1 で 3216、すべて成功（NG なし）。content:status --strict は777件すべて確認済み

**見直しの区切り1 のあとの e2e**（2026-12-27。手元の preview、a49e695 の build。1本ずつ。合わせて約60分）：chapters 301・phase2 91・phase25 253・phase26 100・phase3 124・phase4 196・screens 79・silent-mode 48・old-saves 25・note 133・ux 50・figures 398（`--grammar grammar_027`）・qa-saves 80（qa/phase8-saves）・playthrough --from 10 --to 11 で 574・--from 15 で 314・--from 1 で 3216、すべて成功（NG なし。ゆらぎもなし）。playthrough で、もらった家具が置けなかったとき（第11〜15章の5回）だけ「持ち物に入りました」の知らせが出ることも確かめた。吹き出しの形の文法カードの見た目は、スクラッチの worktree で grammar_028 を見本の形にして e2e figures で確かめた（写真は `e2e-output/review-bubbles/`）

**Phase 8 完了のときの e2e**（2026-12-27。手元の preview、cb036d0。1本ずつ。合わせて約60分）：qa-saves 80（qa/phase8-saves）・chapters 301・phase2 91・phase3 124・phase25 251・phase26 108・phase4 196・screens 79・silent-mode 48・old-saves 25・note 133・ux 50・howto 45（`--commit`）・figures 398（`--grammar grammar_027`）・playthrough --from 10 --to 10 --order reverse 346・--from 15 で 312・--from 1（単独。約27分）3200・pwa-update 18（前の版 4a9f4dd から）、すべて成功。silent-mode は1回目に「ページが勝手に見えなくなった」あと2件 NG（46/48。scripts/e2e/README.md「ゆらぎの記録」の「ページが勝手に見えなくなり」の件）、単独で流し直して 48/48。phase25・phase26 は出る問題の形で件数が少し動く。公開URL（Phase 8 完了の版）でも chapters・howto を流す（公開までの流れ、3章）

**中身（第1〜17章）**
- 章：`src/data/chapters/chapters.json`（第1〜17章）、イベント `src/data/events/`（event_001〜083。event_003 は欠番なので計82件）。章ごとの施設・人物・場面の背景は GAME_SPEC 5章・2-3・6-1、第11〜15章の仕組み（服屋は施設にしない・eventOnly の注文・場面の背景の切り替え・すべて終えたときの言葉 `allDoneJa` など）は docs/DECISIONS.md「Phase 8 で決めたこと」、第16章からは「Phase 9 で決めたこと」
- 教材の件数（2026-12-28。第17章を入れた。`src/data/content.test.ts` の「教材の件数（第17章まで）」で確かめている）：単語423・文法35・会話64・イベント82・おはなし61・読み物15・リスニング76・コラム17・基礎ドリル19テーマ・章末テスト17・家具49点（カタログ36・節目4・物語の中でもらう9）・絵本1・選択肢にしない組18。すべて reviewed: true（`npm run content:status -- --strict` で873件すべて確認済み（2026-12-28））
- 施設15（自宅・カフェ・コンビニ・本屋・公園・駅は「家の近く」、市場・薬局・ポジャンマチャ・大きなカフェ・病院・映画館は「繁華街」、おばあさんの家・海辺・魚市場は「釜山」）、地区3、人物20（名前と立ち絵があるのは 윤하나・이수진・정민호・한지훈・장서연・서현우・강미옥・오윤재・백준영・이수아・최은정・김동현・박순자・조성민 の14人。名札だけは taxi_driver・airport_staff・passerby・receptionist・fish_vendor、声だけは announcement）
- 確認状況の一覧は `npm run content:status`（`--strict` で reviewed: false があれば終了コード 1）

---

## 2. 次にやること

**Phase 9「第2部の後半（第16〜20章）」**（2026-12-27 に計画を承認。決めたことは docs/DECISIONS.md「Phase 9 で決めたこと」）。

**区切り0 でしたこと**（2026-12-27）
1. 新しい図の種類「表」（`table`。GAME_SPEC 4-11、CONTENT_FORMAT 23-6、見本 grammar_032）。
2. 表の並べ方の直し（韓国語を途中で折らない）と、WebKit の e2e（`scripts/e2e/webkit.mjs`。開発用の playwright-core）。BUG-018 を直す前の版で 15件 NG（同じ形を再現）、今の版で NG なし。
3. キーと決め（GAME_SPEC v2.33）：`grandmother`・`cinema_staff`・`cherry_park`、映画館（駅の曲・ロビー）、物語の終わり（新しい画面なし・実績「第2部クリア」）。

**釜山の計画**（2026-12-27 に承認。docs/DECISIONS.md「Phase 9 で決めたこと」）：地区「釜山」（施設：おばあさんの家・海辺・魚市場）。GAME_SPEC v2.34 の 6-1、CONTENT_FORMAT 31-4、ART_GUIDE 4-17 に書いた。セーブデータの形は変えない。

**区切り1 でしたこと**（2026-12-28。コミット1〜4）
1. 釜山の地区（busan）・施設3つ・出口「釜山駅（ソウルへ）」、event_072 でおばあさんの家が開く。おばあさん（박순자）の立ち絵・施設の背景3枚・マップの取り込み。
2. 第16章の教材（教材担当。15ファイル）と家具2点（座布団はもらう・波の絵の額は Lv.10・300）。CONTENT_FORMAT の文法の見本 grammar_032 を本物に差しかえた。
3. マップの札が絵の外にはみ出すときは内側へずらす（`src/components/scene/mapLabels.ts`。前からあった：幅375 の「薬局 目標」、幅320 の地下鉄の駅の出口など）。WebKit の e2e にマップの確かめを足した。
4. 波の絵の額の Lv.10：通しで遊ぶと第16章の終わりで Lv.12（経験値 4328・コイン2870。Lv.10 は 2700）なので、event_077 のあとすぐ買える。
5. quiz-list（e2e-output/quiz-list.md。git には入れない）を第16章まで作り直した（「覚えよう」81か所・⚠ 29組・選択肢にしない組15組）。教材担当が見て、足す組がないか確かめる。

区切り1 は 2026-12-28 に開発者が承認した（写真もすべて問題なし。おばあさんの家の押せる範囲を広げたことと、札を内側へずらす直しは、このままでよい）。

**区切り2 でしたこと**（2026-12-28。コミット1〜6。計画を承認：Q1 A・Q2 A・Q3 (a) A・(b)(c) 推奨どおり。決めたことは docs/DECISIONS.md「Phase 9 で決めたこと」の区切り2）
1. 映画館（`cinema`。繁華街。札は左上のフィルムの飾りの建物 x3 y4 w42 h22。駅の曲・ロビーの背景）と映画館の人（조성민。立ち絵）。event_079 で開き、売店の注文（order_006）は開いたあとも施設の画面から何度でもできる。
2. 第17章の教材（教材担当。18ファイル）と家具2点（映画のポスター・ポップコーンの機械。どちらも event_082 のあと Lv.10）、一枚絵2枚（第17章 cinema_screen、第16章の story_053 に busan_sea）。第16章の直し（grammar_033 の分かれ道の条件「ㄹ 以外」）。選択肢にしない組 pair_016〜018。
3. 魚市場の曲：市場の曲のはじめの調理の音を切った版（`fish_market`。16秒から）。曲の取り込みのスクリプトに始める位置 `start` を足した。**開発者が iPhone で聞いて確かめる**（不自然なら9秒からに変えるか相談）。
4. G열（英字1文字）：読み上げでは 지열 で読ませる、書いた答えは大文字・小文字を区別しない（回答判定のルールに1つ足した）、話した答えは英字1文字を読み（G → 지）にそろえて比べる（`src/learning/judge/latinLetters.ts`）。**iPhone での聞こえ方と、音声認識が何を返すかは未確認**（開発者が確かめる）。
5. quiz-list（e2e-output/quiz-list.md。git には入れない）を第17章まで作り直した（「覚えよう」85か所・⚠ 30組・選択肢にしない組18組・近い候補が足りない単語4語）。教材担当が見て、足す組がないか確かめる。

**区切り2 のあとでしたこと**（2026-12-28。コミット1〜4。開発者の確認と希望。計画を承認：Q1 A・Q2・Q3 B。決めたことは docs/DECISIONS.md「Phase 9 で決めたこと」の区切り2 のあと）
1. 開発者の確認：G열 の読み上げ（「チヨル」）と魚市場の曲（16秒から）は、このままで決まり。区切り2 は承認された。
2. ポップコーンの機械の部屋の絵：白っぽい縁（絵の側で、まわりの床や壁が明るく描かれていた）を教材担当が直した絵で取り込み直した。49点の家具で、取り込みの側で明るい縁が生まれていないことを数で確かめた（写真は e2e-output/room-halo/ と e2e-output/popcorn-fix/。git には入れない）。
3. 映画館の曲（`cinema`。bgm_cinema.mp3。開発者が作った。Lyria 3）。0〜177秒（最後の和音の響きが消えかけるまで）。開発者が iPhone で聞いて確かめた（つなぎ目も問題なし）。
4. 施設の「もう一度遊ぶ」を章ごとに分けた（章の番号と題名の見出しを開け閉め。新しい章が上。はじめはいちばん新しい章だけ開く。開け閉めは保存しない。GAME_SPEC 6-2）。

区切り2 のあとの直しは 2026-12-28 に開発者が承認した（写真もすべて問題なし。ほかの家具に縁の問題はなく、取り込みの処理は直さない。ポップコーンの機械と映画館の曲は開発者が iPhone で確かめた。章分けはこのままでよい）。

**区切り3 でしたこと**（2026-12-28。計画を承認：Q1〜Q4 はどれも A。決めたことは docs/DECISIONS.md「Phase 9 で決めたこと」の区切り3）
1. 第18章の教材（教材担当。14ファイル）。新しい施設・人物・背景はない（自宅とコンビニ）。家具2点（トイレットペーパーの包み・花柄のラグ。どちらも event_088 でもらう。1つのイベントで2点は初めて）、一枚絵 housewarming_table（story_065）。ラグは家具ごとの設定 `fill` を足した（日の当たる帯の花がぼやけたため）。
2. 教材の直し（notes に日付と理由）：event_085 に玄関の背景（Q1）、order_007 に `eventOnly: true`（Q2）、reading_016 に `sent: true`（Q3。読み物に「送ったメッセージ」の見た目を足した。CONTENT_FORMAT 25章）。
3. **乾杯の効果音（Q4）**：開発者が置いた音（assets-inbox/audio/sfx/impactGlass_light.mp3）は、中の題が「グラス乾杯2」で Kenney の音ではなかったので、取り込む前に開発者に確かめた。答えは Springin' Sound Stock（株式会社しくみデザイン）の「グラス乾杯2」で、開発者が規約を確かめた（ゲームに使ってよく、取り出せる場合も認められる。クレジットはいらない。音のファイルそのものの再配布・直リンクは禁止）。効果音 `toast`（public/audio/sfx/toast.mp3）として足し、story_065 の段を cup から toast にした（notes に書いた）。入手先と規約の要点は docs/SOUND_GUIDE.md 4章、GAME_SPEC 10-4（v2.39）。**README などに、素材として配るような書き方や音のファイルへのリンクを書かない**。ゲームにクレジットの画面はない（この音もクレジットはいらない）。開発者が iPhone で聞いて確かめる。
4. playthrough：送ったメッセージの確かめ、注文のボタンを数で確かめる、もらった家具の知らせを家具ごとの行で見る、の3つを直した。
5. quiz-list（e2e-output/quiz-list.md。git には入れない）を第18章まで作り直した（「覚えよう」90か所・⚠ 31組・選択肢にしない組20組・近い候補が足りない単語4語）。教材担当が見て、足す組がないか確かめる。

区切り3 は 2026-12-28 に開発者が承認した（乾杯の効果音 toast と、GAME_SPEC v2.39 の 10-4 に足した「規約でゲームに使うことと音の取り出しを認めている素材も使ってよい」も含む。写真も問題なし。○×の比べる図の「くだ／さい」の折り返しはこのまま。quiz-list の新しい ⚠ 창문／창가 は訳が分かれるので組にしない）。

**乾杯の効果音の e2e**（2026-12-28。手元の preview）：playthrough --from 18（2つの幅）364（toast を鳴らし、cup は鳴らさない）・--ios（幅375）182、webkit --chapters 18 で 94、すべて OK。公開URL（a1d3b3e。Actions は success。toast.mp3 は手元と同じファイル）：playthrough --from 18（2つの幅）364（toast を鳴らす）・webkit --chapters 18 で 94、すべて OK。

**次**：第19章（先生に会う）。**教材と絵ができたら開発者から頼まれるので、それまで待つ**。届いたら計画を出す（区切り4）。第20章で実績「第2部クリア」を足す。

**Phase 9 の前の見直し（相談）**（ここから下は見直しの記録）

**Phase 9 の前の見直し（相談）**。開発者が第11〜15章を学習として遊んだ感想から、計画（Q1〜Q9）を出して承認をもらい（2026-12-27）、区切り1 を終えた。決めたことと理由は docs/DECISIONS.md「Phase 9 の前の見直しで決めたこと」。

**区切り1 でしたこと**（コミット1〜7。2026-12-27）
1. 最初に読む量を減らした：HANDOFF の worktree の手順と Windows の注意 → docs/PROCEDURES.md、e2e のゆらぎ → scripts/e2e/README.md「ゆらぎの記録」、GAME_SPEC 12章の Phase 0〜7 → docs/archive/GAME_SPEC_phase0-7.md（v2.29）。
2. 単語の選ぶ問題のまちがいの選択肢を、正解に近い言葉（長さ・音）から選ぶ。練習・今日の復習は覚えた単語を先に（v2.30。`src/learning/practice/closeness.ts`）。
3. 文法カードの説明を吹き出しの形（`bubbles`）で書けるようにし、答えたあとの1文（`answerNoteJa`）を足した（v2.31。CONTENT_FORMAT 7章・22-1）。
4. もらう家具：第16章からは床（左手前）かラグ（テスト）。持ち物に入ったときは「持ち物に入りました。「部屋を飾る」で置けます」と知らせる（CONTENT_FORMAT 29-2）。

**区切り2 でしたこと**（コミット1〜5。2026-12-27。教材は別の worktree で先に検証してから計画を出した）
1. docs/PART2_MATERIALS_PLAN.md に教材担当の「5-1. 家具の表（第16〜20章。案）」（届いたまま）。
2. 文法カード11枚（grammar_021〜031）を吹き出しの形に入れ替えた（題・例文・ID・level・図の中身は同じ。`content.test.ts` で11枚が吹き出しの形であることを確かめる）。幅375 の写真は `e2e-output/review-bubbles-kugiri2/`。
3. 選択肢にしない組に pair_007〜010（10組に）。
4. まちがいの選択肢どうしも重ねない（v2.32。`confusables.ts` の `overlaps`）。quiz-list の太字を、ゲームが実際に選ぶものにした（それまでは太字の付け方が誤っていた。docs/DECISIONS.md）。

**見直しのあと**：第16〜20章の家具は、PART2_MATERIALS_PLAN 5-1 の案から、章を作るときに開発者が選ぶ。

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
- Phase 5 の検証（2026-12-11）の間は、公開URLの版を変えないため、Claude Code は main に push しなかった（人間との約束。Phase 5 の完了（2026-12-12）で外した）。Phase 6 の検証（2026-12-15〜16）と Phase 8 の検証（2026-12-26〜27）の間も同じ約束をし、**Phase 8 では、検証が終わったと人間が伝えたとき（2026-12-27）に外した**。次の検証で同じ約束をするかは、そのとき人間と決める。
- 終わった Phase の検証の記録は、Phase の完了のときに docs/archive/ に移す（中身はそのまま。書き換えない）。Phase 0〜6 は QA_REPORT_phase0-6.md、Phase 8 は QA_REPORT_phase8.md（手順は QA_PHASE8.md）。QA_REPORT.md には、重大度の基準・状態の流れ・検証記録の表・これまでの記録・要実機確認・改善提案・最後の完了の記録を残し、次の検証の結果はその後ろに書いてもらう。**次の不具合の番号は BUG-019**。
- 開発者が iPhone で見つけた不具合は、Claude Code が QA_REPORT に BUG-n として書く（BUG-010・BUG-018 の形。「発見：開発者のスマホでの確認（日付、iPhone 13・Safari）。Claude Code が記録」）。再検証は開発者の iPhone で、結果も Claude Code が書く。

### 技術
- 追加したパッケージ：es-hangul（ハングルの組み立て、Phase 1）、sharp（画像の加工。開発用のみ、Phase 1.5）、vite-plugin-pwa（PWA。開発用のみ、Phase 4）。ほかは追加していない（音声認識の型は `src/audio/recognition.ts` で自前で定義。Phase 5 でも足していない）。追加するときは必ず確認を取る。BGM の加工の ffmpeg はパッケージではなく、PC に入っているものを使う。
- ハングルの音節の分解・組み立ては `src/learning/hangul/jamo.ts`。小テストとリスニングの問題は乱数を引数で受け取り、テストでは種を固定する。
- lint は oxlint（`--deny-warnings`）。`src/game`・`src/learning`・`src/data`・`src/storage` から画面（components・pages・app）を読み込むと lint でエラーになる。
- TypeScript 7 は `noUncheckedIndexedAccess` あり。`scripts/` は Node 24 で `.ts` を直接動かす（import には `.ts` の拡張子を付ける）。
- 元の画像（PNG・JPEG）と元の音は git に入れない。加工した WebP・MP3 と一覧（manifest.json・audio.json）だけをコミットする。
- 教材データに問題があると、そのデータだけ除外してゲームは動き続ける（タイトル画面に件数が出る。開発時のみ）。
- Service Worker は Phase 4 の PWA で入れた（vite-plugin-pwa）。新しい版の切り替え方と保存のしかたは、2章「PWA：新しい版の切り替えと保存」。

### 区切りの進め方（Phase 5・6・8 で使った形）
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
| 自宅・家具・成長・実績 | docs/DECISIONS.md「成長と自宅」、CONTENT_FORMAT 29-2（第16章からのもらう家具）、docs/PROCEDURES.md「家具を足すとき」、docs/PHASE4_HOME_PLAN.md（部屋の絵からの家具の切り出し。コードのコメントが指している） |
| 第4〜10章の仕組み（地区・絵本・一枚絵・好きな順に訪ねるイベントなど） | docs/DECISIONS.md「Phase 5 で決めたこと」 |
| 文法カード・図（分かれ道・変化の段階・比べる図・札つきの絵・吹き出しの形） | docs/CONTENT_FORMAT.md 7章・22章（22-1 吹き出しの形）・23章、docs/DECISIONS.md「Phase 8 で決めたこと」「Phase 9 の前の見直しで決めたこと」 |
| 絵（立ち絵・背景・図・マップ） | docs/ART_GUIDE.md、docs/PROCEDURES.md「画像の取り込み」「人物・施設・図の絵のIDを足すとき」「背景IDの追加のしかた」 |
| PWA・新しい版の切り替え | docs/DECISIONS.md「PWA：新しい版の切り替えと保存」 |
| セーブデータ・設定の形を変える | docs/PROCEDURES.md「セーブデータの移行」 |
| e2e（ブラウザでの確認） | docs/PROCEDURES.md「ブラウザでの確認」、scripts/e2e/README.md |
| Antigravity の検証の準備 | QA_GUIDE.md。前回の手順 docs/archive/QA_PHASE8.md（次の手順書の形の見本）と検証用のセーブデータ qa/phase8-saves/（作り方は `scripts/e2e/save-points.mjs` と docs/DECISIONS.md「Phase 8 で決めたこと」の「Phase 8 の検証と承認」）。その前は docs/archive/QA_PHASE6.md・qa/phase6-saves/ |
| 第2部（Phase 8・9） | GAME_SPEC 5章（第11〜20章）・2-3・6-1・12章、docs/PART2_MATERIALS_PLAN.md（教材担当の計画）、docs/DECISIONS.md「Phase 8 で決めたこと」（施設ID・場面の背景・注文・図・すべて終えたときの言葉など） |
| AI会話（Phase 7。見送り） | docs/AI_CONVERSATION.md（「Phase 7 の結論」に不採用の理由と「次に試すなら」）、GAME_SPEC 12章。評価を流し直すときは docs/ai-eval/README.md（スクリプトは scripts/ai-eval/。`npm run ai:eval`・`ai:report`・`ai:try`。キーは `.env.local` の GEMINI_API_KEY。git に入らない）。区切り0 の経緯と、採用した場合の区切り1 の方向は docs/archive/HANDOFF_phase7-complete.md |
| 経緯・前の Phase の記録・計画・変更履歴 | docs/archive/（README.md に一覧） |

---

## 5. 先送りにした課題

| 課題 | 今の動き | いつ決めるか |
|---|---|---|
| e2e のゆらぎ（たまに落ちて、単独で流し直すと通るもの） | これまでの6件（screens・note の止まり、phase3 の1件欠け、44px、phase4 のラグの印、phase2 のハングルの音、ページが勝手に見えなくなる）は scripts/e2e/README.md「ゆらぎの記録」に移した（2026-12-27。文はそのまま） | また起きたら、その表に書き足し、表の「いつ決めるか」のとおりにする |
| 検証の手順書の「変化の段階の図」の並びの書き方（Antigravity の Phase 8 検証の改善提案） | docs/archive/QA_PHASE8.md の B1 の手順2 に「1280px では横、375px では縦」とあるが、文法カードの中の図は PC でも幅が約476px なので、変化の段階の図は幅1280 でも縦に並ぶ（区切り0.5 の決まりどおり。docs/DECISIONS.md「Phase 8 で決めたこと」）。QA_PHASE8.md は検証に使った手順書なので書き換えていない（Q4 A） | 次の検証の手順書（Phase 9）を作るときに、「文法カードの中の変化の段階の図は、幅1280 でも縦」と書く |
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
| 繁華街の札のない建物 | **終わり**：屋台のテントは第10章でポジャンマチャ（pocha）に、大きなカフェ（第12章）・病院（第13章）は Phase 8 で、映画館（第17章）は Phase 9 区切り2 で札を付けた。繁華街の絵の建物で札のないものは、もうない | － |
| ポジャンマチャの曲 | 市場の曲（market）を使い回す（区切り7 の Q1 の A）。魚市場（第16章）は、Phase 9 区切り2 で、市場の曲のはじめの調理の音を切った版（fish_market）にした | 開発者が夜の屋台の曲を作りたくなったら差し替える |
| 幅320 で時計の図が2つ続くとき（第8章 event_030） | 時計の図（幅226px）が2つ横に入らず、縦に並ぶ。Phase 6 区切り3 で playthrough を幅320 で全章流して気づいた（e2e の「横に並ぶ」の確かめは幅375 以上を前提に書いてあり、1件 NG。ゲームの作りは変えていない） | 幅320 の端末で困ると言われたら、時計を小さくして並べるか決める（それまで e2e の幅320 は第1章だけ `--to 1` で流す） |

ほかに覚えておくこと（iPhone での確かめの記録は docs/archive/HANDOFF_phase6-complete.md 4章、Phase 8 は QA_REPORT の「Phase 8 完了の記録」）：
- **Phase 5 で、iPhone での確認の結果をまだ受け取っていないもの**：机の脚・いすの背もたれの直し（4c2ba4d）のあと、アルバムで見返すおはなしの曲（7dfd915）。
- Phase 5 の要実機確認で、まだ確かめていないもの（docs/archive/QA_REPORT_phase0-6.md の「Phase 5 完了の記録」）：「話す」で答える（第5章のタメ口の会話・第10章の自由会話・注文）、本屋・駅・公園・コンビニの曲と絵本の曲（確かめた記録がない）、iPhone でのマップの地区の切り替え。家具の置き場所のタッチ操作と、新しい会話の「話す」は、Phase 8 で開発者が第11〜15章で確かめた（2026-12-27）。
- Phase 6 で、iPhone で確かめていないもの：曲を素早く切り替えたときの音の聞こえ方（BUG-015 の直しのあと。QA_REPORT「Phase 6 完了の記録」）。
- 未確認のまま：「動きを減らす」がオンの端末での演出の初期値、音声認識のないブラウザ（Firefox など）でマイクと「話す」が出ないこと（単体テストだけ）、iPhone 実機での `?debug=audio` の欄の見え方、iPhone でホーム画面に追加したアプリとして起動したときの新しい版の切り替え。
- **Android の実機は確かめない**（知り合いに Android の人はいない。2026-12-13、PHASE6_PLAN の Q6）。要実機確認の一覧から外した（QA_GUIDE の「実機確認が必要な項目」も iPhone だけにした）。QA_REPORT の過去の記録にある Android の行は変えていない。Android の「戻る」の作り（2章の `useBrowserBack`）はそのまま残す。
