# 作業の手順（docs/PROCEDURES.md）

絵・音の取り込み、家具・ID の足し方、セーブデータの移行、ブラウザでの確認（e2e）の手順と注意点です。**その作業をするときに読む**（索引は docs/HANDOFF.md 4章）。
2026-12-16（Phase 6 完了）に、引き継ぎメモ（docs/HANDOFF.md）の3章から、中身を変えずに移した。

> 文中の「1章」〜「6章」は、分ける前の docs/HANDOFF.md の章の番号：1章（今の状態）・5章（Phase 6）・6章（Phase 5 の記録）は docs/archive/HANDOFF_phase6-complete.md、2章（決めたこと）は docs/DECISIONS.md（このほか、毎回守るものは docs/HANDOFF.md 3章）、3章（手順）は docs/PROCEDURES.md（区切りの進め方・Windows・公開の流れは docs/HANDOFF.md 3章）、4章（先送りの課題）は docs/HANDOFF.md 5章。docs/PHASE3_MATERIALS_PLAN.md・PHASE5_MATERIALS_PLAN.md・PHASE6_PLAN.md、QA_PHASE5.md・QA_PHASE6.md、QA_REPORT.md の Phase 0〜6 の記録（QA_REPORT_phase0-6.md）は docs/archive/ に移した。

---

### 画像の取り込み（`npm run assets`）
1. 人間が `assets-inbox/` に PNG か JPEG を置く（ファイル名は docs/ART_GUIDE.md の5章）。同じ名前が複数あれば新しいほうを使う。
2. `scripts/assets/assets.config.json` に、何として使うかを書く（`characters`／`backgrounds`／`map`／`cg`（一枚絵）／`cellSheets`（1枚を枠ごとに切り分けるもの。メニューの品物の絵・説明の図の絵））。
3. `npm run assets` を実行する。`public/assets/` に WebP、`src/data/assets/manifest.json` に一覧ができる（`?v=ハッシュ` 付き）。
4. 目で確かめる。立ち絵の透過は `npm run assets -- --preview <フォルダ>` で確かめられる。
5. WebP と manifest.json をコミットする。

注意：
- マップ（`maps`）は、元の絵（幅1080）と一緒に、小さい絵 `map/<キー>_small.webp`（幅360・品質55・約50KB。`mapSmallWidth`・`mapSmallQuality`）を作り、一覧の `small` に書く（Phase 6 区切り3）。タイトル画面では小さい絵を先に出し、元の絵が読めたら上に重ねる（`Backdrop.tsx`。ぼかした左右は小さい絵のまま）。元の絵は小さい絵を読み終えてから読み始める（初めは同時に読んでいたが、遅い回線で取り合って小さい絵がタイトルより1〜2秒遅れたため）。
- 立ち絵は「表情を横に並べた1枚の画像」から作る。人物どうしの間に背景だけの縦のすき間が必要。体の中心（下15%）でそろえている。
- 이수진 のかんざしの葉は緑なので、`keepGreen`（元の画像の画素の位置）で守っている。**表情の画像を作り直したら、この数値も直す。**
- 加工のしきい値は `scripts/assets/imageOps.ts`。テストは `imageOps.test.ts`。

### 家具を足すとき（Phase 4 で決めた流れ。2026-11-30 に人間が確認）
1. **データ**：教材担当が `src/data/furniture/furniture.json` に家具を足す（ID は `furniture_022` から。置く場所 `slot`・値段・レベル・節目・絵のキー `image`・韓国語の名前の単語 `vocab`・本当の幅など。形は docs/CONTENT_FORMAT.md 29章）。韓国語の名前は単語の教材にも足す。絵が届く前でも、場所の真ん中に仮の絵（絵文字）で出る。
2. **家具だけの絵 `fur_〈キー〉`**：人間が Gemini で、docs/ART_GUIDE.md 4-5 の作り方で作る（カタログ・持ち物の小さな絵になる）。
3. **部屋に描き込んだ絵 `room_〈キー〉`**：人間が Gemini で、部屋の絵（`bg_home_room`）を1枚目、手順2の `fur_〜` を2枚目に添付して作る（ART_GUIDE 4-5-2 の指示文。場所の目安の範囲を伝える）。**渡す絵は、家具とその影以外を `bg_home_room` と同じにしてもらう**（生成し直すと近くの家具（ベッドの布団・クッションなど）まで描き直されることがあり、その違いも家具の絵に入る。第10章のコートハンガーで起きて、教材側で差しかえた。ART_GUIDE 4-5-2 の決まりにも書いた）。取り込んだら、置く前と置いたあとの部屋の写真を比べ、変わったのが家具の形の所だけかを確かめる。
4. 両方を `assets-inbox/` に置き、Claude Code が `npm run assets` で取り込む。家具の小さな絵（`assets/fur/`）と、切り出した家具・影・光（`assets/room/`）、`manifest.json` の `roomFurniture` ができる。設定を書き足す必要はない（`image` のキーから探す）。
5. **取り込みの知らせを読み、人間に伝える**（ログの `room_〜：…`）。
   - 取り込まない（作り直しが要る）：部屋の絵と大きさが違う・ずれている、探す範囲の外まで続いている、ほかの場所と重ならない範囲（限界）からはみ出している、家具が見つからない。
   - 取り込むが知らせる：目安の範囲より大きい、探す範囲の外も変わっている（Gemini が家具以外を描き変えていないか）。
   - 分け方を目で確かめるときは `npm run assets -- --preview <フォルダ>`（赤＝家具、青＝影、黄＝光）。
6. 幅375で、ほかの場所の家具と組み合わせた画面写真（重なり・光・影）を撮って人間に見せ、iPhone で確かめてもらう。切り出しがうまくいかない家具だけ、`roomCut.items` でその家具の `params` を変える（例：木の引き出しの `smallHole`）。
7. WebP と manifest.json をコミットする（元の PNG は入れない）。絵の中身が変わっても、新しい版の切り替え（2章「PWA」）で端末の絵も入れ替わる。

### 布団・カーテンを足すとき（Phase 10。2026-12-30。GAME_SPEC 6-3「部屋の模様替え」）
1. **データ**：教材担当が `src/data/furniture/furniture.json` に、`slot` が `bedding`・`curtain` の家具として足す（docs/CONTENT_FORMAT.md 29-3）。
2. **絵**：人間（教材担当）が Gemini で、部屋の絵（`bg_home_room`）の布団（またはカーテン）だけを描き替えた全体の絵 `room_〈キー〉` を作る（docs/ART_GUIDE.md 4-22）。家具と同じく、描き替えた所以外は `bg_home_room` と同じにし、大きさを変えず、ずらさない。**輪郭は元の布団・カーテンからはみ出さない**。`fur_〜` は作らない。
3. `assets-inbox/` に置き、`npm run assets` で取り込む。布団・カーテンは家具より先に切り出され（ログの「布団・カーテン：〜」）、`assets/room/〈キー〉.webp`（重ね絵）と `assets/fur/〈キー〉.webp`（小さな絵。`roomCut.covers` の `thumb` の範囲から自動で作る）ができる。
   - 切り出し方（Phase 10 区切り1 の Q2 の A。2026-12-31）：描き替えた所の外は元の部屋の画素なので、ずれを許さず、色も合わせずに、元の部屋との差（R・G・B のいちばん大きい差）が 8 を超える所を拾い、閉じたあと**輪郭の中の穴を全部うめる**（`roomCut.coverParams`）。新しい柄の一部が元の色と同じでも（しまの布団の灰色のしまと、元の布団の影など）、元の布団・カーテンが透けない。ふつうの家具の切り出しは変えていない。描き替えた所の広さはログの「描き替えた所：…（部屋の n%）」で、教材担当が作った範囲の広さ（第21章：布団 8.3%・カーテン 7.1%）とくらべる。
4. **家具のかけらの直し**：布団・カーテンの絵があると、探す範囲（`roomCut.slots` の `search`）が布団・カーテンの限界と重なる家具を、すべて切り直す（今の家具では、部屋に描き込んだ55点すべて。9分ほどかかる）。重ね絵の所で、家具の本体が元の部屋とほぼ同じ色（`roomCut.fragment.threshold`、差18未満）で、切り抜きの外につながっている画素を透明にし（輪郭の中に囲まれた所は残す）、家具ごとに「布団・カーテンの所のかけら：n 画素を透明にしました」と出す。`roomCut.fragment.warn`（1500）より多ければ「見てほしいこと」に出る。本物の家具の部分が消えていたら、その家具だけ `roomCut.items.〈キー〉.coverFix: false` にする。最初の布団・カーテンのときは、透明にした所から元の部屋（ほぼ同じ色）が見えるので、見た目はほとんど変わらない。
   - **自動の直しで消えないかけら**（元の部屋と少し違う色で描かれた布団・カーテン。区切り0 の試しでは、勉強机の立てた本とランプのすき間、本棚の左上、木の引き出し・パンダジの上の縁など）は、家具ごとに消す範囲を `roomCut.items.〈キー〉.coverErase` に書く（部屋の絵の % で `[左, 上, 右, 下]` の並び）。範囲の中で、布団・カーテンの重ね絵のある所だけ家具の本体を透明にする（範囲の縁はぼかさない）。ログに「決めた範囲（coverErase nか所）で〜画素を透明にしました」と出る。
   - 範囲は、本物の布団・カーテンの絵で、組み合わせの写真を見て決める。**本・ランプ・鉢などを削らないよう、細い所は小さな四角をいくつか並べる**。決めたら、家具ごとに直す前と後の写真（元の大きさの切り抜き）を人間に見せ、最初の布団・カーテンのときに見た目が変わらないことも確かめる（区切り0 の承認。2026-12-31）。
   - 自動の直しを広げる（ずれを許して比べる・差の決まりをゆるめる）のは使わない（本物の家具を削る。区切り0 の試しで、勉強机の青い本が削れた）。`coverErase` で直らない家具は、家具の部屋の絵（`room_〈家具〉`）の描き直しを人間に相談する。
   - **家具の部屋の絵を「家具のほかは元の部屋に戻す」形に描き直してもらったとき**（区切り1 の花びん。ART_GUIDE 4-23）は、その家具に `roomCut.items.〈キー〉.coverHoles: 8` を書く。布団・カーテンの所で、元の部屋との差が 8 未満の画素を、家具に囲まれた穴（花のすき間など）でも透明にする（`clearCoverHoles`）。ログに「元の部屋との差が 8 未満の画素（囲まれた穴も。coverHoles）」と出る。ふつうの家具には書かない（囲まれた穴は、白い鉢など本物の家具の部分のことがある）。直したら、9通りの写真と、最初の布団・カーテンのときの見た目が変わらないことを確かめる。
    - 区切り1（2026-12-31）で範囲を決めて分かったこと：範囲で消した所は、最初の布団・カーテンのときは元の部屋の絵が見える。元の部屋とほぼ同じ所（脚のすき間から見える元のカーテン、上の板のふちの線の上に残る元の掛け布団など）を消すなら、最初の見た目はほとんど変わらない。**家具の絵の中で、元のカーテンがランプの光で明るく描き直されている所**（灯ろう・月の形のランプ）を消すと、最初の見た目も光の当たらない元のカーテンに変わる（報告で写真を見せる）。範囲は家具のふちの線・本物の部分（ひも・金具・脚）にかけない（ふちの線の上の細いかけらは、線より上の行だけで消す）。色が布団・カーテンとほとんど同じ本物の部分（花びんの白い花びら）があると範囲では分けられないので、描き直しを相談する。決めた範囲と家具ごとの写真は DECISIONS「Phase 10 で決めたこと」の区切り1。
5. **取り込みの知らせ**（家具と同じものに加えて）：探す範囲の外が元の部屋と同じになっていない（差が 8 を超える画素が 1% より多い。Gemini の絵を合わせただけの絵など。取り込まない）、描き替えた所が見つからない・探す範囲の外まで続いている・限界からはみ出している（取り込まない）、小さな絵の範囲に描き替えた所がない（取り込まない）。
6. **確かめ**：`node scripts/e2e/remodel.mjs <URL>`。布団・カーテンと重なる家具ごとに、全部の種類との組み合わせを撮った一覧（`e2e-output/remodel/combos/`）と、家具をいっぱいに置いた部屋の全部の組（`e2e-output/remodel/rooms/`。375・1280）ができる。重ならない家具は `e2e-output/remodel/not-overlapping.txt`。一覧を見て、ずれ・かけら・消えた所がないかを確かめ、人間に見せる。
7. WebP と manifest.json をコミットする（切り直した家具の WebP も変わる）。

### 音の取り込み（`npm run audio`）
- 元の音を `assets-inbox/audio/` に置き、`scripts/audio/audio.config.json` に書いて `npm run audio`。`public/audio/` に MP3、`src/data/assets/audio.json` に一覧ができる。素材の名前・入手先・ライセンスは docs/SOUND_GUIDE.md の一覧に足す。
- 場面の効果音のIDを足すときは、`src/data/types.ts` の `SCENE_SOUNDS` と CONTENT_FORMAT 10-11 の表にも足す（足さないとテストが失敗する）。作った音（sizzle・subway）は、2章「Phase 5 で決めたこと」の「音」。

### 人物・施設・図の絵のIDを足すとき（Phase 5）
- 施設：`locations.json`（`district`・`mapArea`・`bgm`・あれば `staff`）、背景 `bg_<施設ID>`、CONTENT_FORMAT 10-3 の表、`content.test.ts` の staff の表と地区の一覧。開くイベントの `unlocks`。
- 人物：`characters.json`（名前のない人物は `roleJa` だけ。声だけなら `voiceOnly: true`）、CONTENT_FORMAT 10-4 の表、`content.test.ts` の名札だけの人物の一覧。立ち絵は `assets.config.json` の `characters`（表情を横に並べた1枚。人物の間に緑のすき間）。
- 図の絵：`FIGURE_IMAGES`（types.ts）、CONTENT_FORMAT 10-15、`assets.config.json` の `cellSheets` か `figures`（2章「図」）。

### 背景IDの追加のしかた
- **施設の背景**（例：コンビニ）：`assets.config.json` の `backgrounds` に `{ "id": "convenience_store", "file": "bg_convenience_store.png" }` を足して `npm run assets`。IDは施設IDと同じにする。
- **場面の背景**（例：玄関。施設ではないもの）：
  1. `src/data/types.ts` の `SCENE_BACKGROUNDS` にIDを足す
  2. docs/CONTENT_FORMAT.md の 10-7 の表に行を足す（足さないとテストが失敗する）
  3. `assets.config.json` の `backgrounds` に足して `npm run assets`
- イベントでは `{ "type": "background", "id": "…" }`、おはなしでは場面（`scene`）で切り替える。画像がない間は施設の背景のまま進む。

### セーブデータの移行（形式を変えるとき）
形式の変更は**必ず先に確認を取る**（CLAUDE.md）。承認後の手順：
1. `src/storage/saveData.ts`：`CURRENT_SAVE_VERSION` を上げ、新しい型（`SaveDataV7` など）と検証を足す。
2. `src/storage/migrations.ts`：`MIGRATIONS[6]`（v6→v7）を足す。古い移行は消さない（v1 からでも順に移行できるようにする）。
3. 移行のテストを書く（`src/storage/*.test.ts`）。読み込めないデータは退避（`seoul-life:save-backup:<日時>:corrupt`）してから新規開始を選べる仕組みがすでにある。
4. 設定（`src/storage/settings.ts`）も同じ考え方で、version を上げて古い版から移す。端末によって初期値が違う項目は、`defaultSettings(options)` に端末の情報（`prefersReducedMotion`・`hasAudioSession`）を渡して決める（`src/app/boot.ts`）。
5. `scripts/e2e/browser.mjs` の `SAVE_VERSION` と `FAST_SETTINGS`（version と新しい項目）、`old-saves.mjs` の期待する版を上げる。chapters・phase26 なども設定の版を確かめているので、`grep -rn "version" scripts/e2e` で探して直す。
- 教材が変わって、セーブデータの「途中のイベントの段階の番号」がずれた場合は、範囲に収めて再開する（`resumeStep`。5章）。

### ブラウザでの確認（`scripts/e2e/`）
- 使い方と各スクリプトの中身・件数は `scripts/e2e/README.md`。`npm run build` → `npm run preview` → `node scripts/e2e/chapters.mjs http://localhost:4173/seoul-life/`。公開URLでも同じように動かせる。
- 17本：webkit（Phase 9 区切り0。WebKit で章の「覚えよう」のカードのはみ出しを確かめる）・figures（Phase 8 区切り0.5。分かれ道の図・変化の段階の図を使う文法カードを開いて、数・並べ方・はみ出しを確かめ、写真を撮る）・howto（Phase 6 区切り5。遊び方の画面を開く・見出しの開け閉め・戻る・版の番号。`--commit` で公開した版の番号かも確かめる）・ux（Phase 6 区切り3。読み込み中の画面・タイトルの小さい絵・設定から戻る・「戻る」・別解の見え方）・note（Phase 6 区切り2。ノートの書き取り）・chapters（第1〜3章を通して遊ぶ。旧 first-day）・**playthrough（Phase 5。教材のイベントに沿って章を通して遊ぶ。`--save-points` で検証用のセーブデータも書き出す）**・**qa-saves（区切り8。検証用のセーブデータを読み込み、QA_PHASE5・QA_PHASE6 の (B) の始まりの画面まで行けるか。`--dir` を付けなければ qa/phase6-saves）**・phase3（読み物・注文・図・形が変わる言葉など）・phase4（書き出し・読み込み・PWA・成長・部屋を飾る）・pwa-update（新しい版への切り替え。2つの build を渡す）・silent-mode（マナーモード・マイク・`?debug=audio`）・phase2・phase25・phase26・screens・old-saves、と共通の部品 browser.mjs・practice-answers.mjs・staticServer.mjs（pwa-update が使う）。
- **ページが勝手に見えなくなる対策**（Phase 6 区切り6）：`browser.mjs` は1秒ごとにページの本当の見え方を調べ、見えなければ前に出す（出力に「前に出した」）。写真の命令は15秒で返らなければ1回だけ撮り直す（出力に「撮り直す」）。同じスクリプトを2本同時に流さない（作業フォルダ `e2e-output/<名前>/profile` が同じなので、後から始めた方が前のブラウザを止める）。
- **playthrough.mjs の使い方**：`node scripts/e2e/playthrough.mjs <URL> --from 9 --width both`。
  - `--from N`：N が2以上なら、その前の章のイベントを終えたセーブデータから始める。`--from 1` は、はじめから（第10章までで 1332件。35分ほどかかる）。`--to N` で終わりの章、`--width 375|1280|both`。
  - 新しい章を入れたときは `--from <その章>`（第10章で 270件）と、ときどき `--from 1` を流す。公開URLでは `--from <前の章>` で2章分を流している。
  - `--order reverse`：始められるイベントが複数あるとき、ファイルで後のものから遊ぶ（第10章の訪問を逆の順に遊ぶ確かめ。区切り7 で足した）。
  - `--shots`：段階ごとの最初の画面を `e2e-output/playthrough/` に撮る（章の見た目の確認用）。`--ios`：偽の audioSession と本物のマウス操作で iPhone の音の扱いをまねる。
  - 教材のデータから期待する値を読むので、章を足すだけで動く。新しい仕組み（場面の背景・名札・効果音・図など）を足したときは、確かめを書き足す。
  - **効果音のファイルの確かめ**：おはなしの場面の効果音のうち音のファイルがあるもの（subway など）は、読み込んだことを performance の記録で確かめる。(1) 止まった音の出口は、スクリプトの `click()` ではブラウザが動かさないので、そのおはなしの最初の「次へ」を本物のマウス操作（CDP の `Input.dispatchMouseEvent`）で押す。(2) 記録は初期値の 250件であふれ、ページの読み込み直しで消えるので、記録の上限を広げ（`performance.setResourceTimingBufferSize`）、段階を進めるたびに読み込んだ音を集めておく。区切り6 で、この2つが原因で `--from 1` だけ NG になった（ゲームの不具合ではない）。
- e2e をまとめて流すときは、`npm run build` → `npx vite preview --port 4173 --strictPort` を裏で動かし、スクリプトを順に流して結果をファイルに書く（30〜40分）。終わったら preview を止める。
- pwa-update の前の版の build は `git worktree add <場所> <前のコミット>` で取り出して作る（README）。Windows の Node 24 の `fs.cpSync` は、日本語を含む場所で落ちる（終了コードだけ残る）ことがあったので、e2e では使わない。
- ヘッドレスの Edge（なければ Chrome）を使う。追加のパッケージは不要。ただし `webkit.mjs`（Safari と同じ描画の仕組みで、カードのはみ出しを確かめる。Phase 9 区切り0）だけは開発用の `playwright-core` を使い、初めて使う前に1回だけ `npx playwright-core install webkit` を流す。新しい章を入れたら `node scripts/e2e/webkit.mjs <URL> --chapters <その章>` を流す。
- **ヘッドレスでは音が聞けない**。読み上げ・音声認識・`navigator.audioSession` は偽物を入れて流れを確かめる（phase2・phase26・silent-mode・note）。実際の音・認識のよさ・マナーモードの効き方は、報告で「未確認」に入れる。
- **韓国語の声があるかは、PC と Edge による**：この作業 PC のヘッドレスの Edge には、通信で使う韓国語の声（Microsoft … Online (Natural) の ko-KR）がある（2026-12-13 に分かった）。「読み上げが使えない端末」を確かめるときは、偽物で韓国語の声を隠す（note.mjs の `e2e:noSpeech`、phase26 の `e2e:noSpeech`）。
- 効果音は、ブラウザを「操作の前は音を出さない」設定で起動し、本物のマウス・指の操作（`Input.dispatchMouseEvent`・`dispatchTouchEvent`）で確かめる。
- 重ねて出す板は `main` の外（`#overlay-root`）にあるので、`mainText()` では読めない。
- 日付をずらす確認：localStorage の `e2e:dayOffset`（日数）。
- はみ出しの確認：`phase25.mjs` の `fitsCheck`（幅320・360・390px）。
- 起動時に Edge のプロフィールのフォルダで `EPERM` が出たら、前のヘッドレスの Edge が残っている。コマンドラインにプロフィールの場所を含む msedge を止め、数秒待ってから流し直す（別のプロフィール名で開いてもよい）。
- `viewport(幅, 高さ, mobile)` の3つ目を忘れない（スマホの幅で確かめるとき）。
- **偽の読み上げ（`phase26.mjs`）**：localStorage の `e2e:noSpeech`・`e2e:rateStrength`・`e2e:latency`・`e2e:elapsed` で端末の性質を変えられる。
- **偽の audioSession（`silent-mode.mjs`）**：`e2e:sessionType` で、開いたときの値を決められる（前のページの値が残っている端末をまねる）。
- **確認の前に、必ずビルドし直す**（`npm run preview` は `dist/` を出すだけ）。
- **playthrough の「翌日の今日の復習」の確かめ**（区切り2 で直した）：この PC の Edge には韓国語の声があるので、復習の最初の問題が「聞いて選ぶ」になることがある。そのときは偽の読み上げを入れて「▶ 聞く」を押し、読み上げた言葉で確かめる。
- **単語の小テスト（Phase 6）**：e2e の初めの設定ではオフ。オンで遊ぶ確かめは playthrough だけ（各章の最初の単語の「覚えよう」。localStorage の `e2e:fakeSpeech` を '1' にして開き直すと偽の読み上げが入り、「聞いて選ぶ」が出る。終えたら設定をオフに戻し、偽の読み上げを外して開き直す）。新しい e2e で「覚えよう」を通るときは、`FAST_SETTINGS` を使う（使わないと小テストが出て「覚えた！」の先で止まる）。
- phase2 の「話す：途中の結果を『聞こえた言葉』として出す」は、まれに1件落ちる。流し直せば通る。
- 教材を変えたら、chapters.mjs の教材に合わせた部分を直す（多くは教材から値を読むようにしてある）。
- 画面の下に固定して出すもの（`?debug=audio` の欄など）は、e2e のクリックを横取りすることがある。

### 教材を別の worktree で先に確かめる
2026-12-27（Phase 9 の前の見直し）に、docs/HANDOFF.md 3章「区切りの進め方」の3 から、中身を変えずに移した。

3. 計画の前に、**別の worktree で先に検証する**（教材を src に入れて validate・typecheck・test を流し、足りない登録（施設・人物・背景・図・効果音のID など）を洗い出して計画に書くため）。作業ツリーの src は承認まで変えない。手順：
   - `git worktree add <スクラッチの場所>/wt HEAD`
   - `node_modules` はつなぐ：`cmd //c mklink /J <wt>\node_modules <本体>\node_modules`
   - 教材を `<wt>/src/data/` に写して `npx tsc -b`・`npx vitest run` を流す
   - **片づけるときは、先につなぎを外す**（`cmd //c rmdir <wt>\node_modules`）。そのあと `git worktree remove --force <wt>`。外さずに消すと、本体の node_modules の中身まで消えるおそれがある
   - **worktree で `npm run assets` を試したときは、本体で取り込む前に `node_modules/.cache/room-cut` を消す**。切り出しの記録（cache）は node_modules の中にあり、つないだ worktree と共有される。消さないと、本体では絵のファイルが古いまま、manifest の `?v=` だけが worktree で作った版になる（区切り7 で起きた。家具の絵と一覧が食い違う）

### Windows での作業の注意
2026-12-27（Phase 9 の前の見直し）に、docs/HANDOFF.md 3章から、中身を変えずに移した。

- 作業ツリーのファイルが CRLF になっていることがある。完全一致で書き換える前に、`sed -i 's/\r$//'` で LF にそろえる。
- 書き換えの小さなスクリプトは Python で書き、`python -I` で動かす。韓国語を `print` すると cp932 でエラーになるので、出さない（出すなら `sys.stdout.buffer` に UTF-8 で）。
