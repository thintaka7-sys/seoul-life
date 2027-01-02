// 実際に data/ に置かれている JSON がすべて検証を通ることを確かめる。
// CI で失敗すると公開されないため、壊れた教材が公開URLに出ることはない。

import { describe, expect, it } from 'vitest'
import { assets, audioAssets, backgroundImage, bookImage, cgImage, content, findCharacter, findConversation, findLocation } from './index'
import { figureOf, personAtLocation } from '../game/characters/figure'
import { contrastRatio, readableTextOn } from '../game/theme/color'
import { formatIssue } from './validate'
import { grammarBubbleIssues } from './grammarLimits'
import { chapterTestKeys, chapterTurnIds, testSettings } from '../game/tests/chapterTest'
import { formKeysOf } from '../learning/forms/forms'
import { allDoneText } from '../game/events/objective'
import { advanceStory, chooseInStory, currentShown, startStory } from '../game/story/storyRunner'
import { settleGrowth } from '../game/progression/growth'
import { createNewSave } from '../storage/saveData'
import { textChunks } from '../learning/gloss/chunks'
import { normalizeAnswer } from '../learning/judge/judgeAnswer'

describe('data/ の実データ', () => {
  it('検証で問題が1件もない', () => {
    expect(content.issues.map(formatIssue)).toEqual([])
  })

  it('施設・キャラクター・イベントが読み込まれている', () => {
    expect(content.locations.length).toBeGreaterThan(0)
    expect(content.characters.length).toBeGreaterThan(0)
    expect(content.events.length).toBeGreaterThan(0)
  })

  it('ゲームに入っている教材は、すべて確認済み（reviewed: true）。Phase 8 の完了条件（GAME_SPEC 12章）', () => {
    const notReviewed: string[] = []
    let count = 0
    const walk = (value: unknown, path: string): void => {
      if (Array.isArray(value)) {
        value.forEach((v, i) => walk(v, `${path}[${i}]`))
      } else if (typeof value === 'object' && value !== null) {
        const record = value as Record<string, unknown>
        if ('reviewed' in record) {
          count++
          if (record['reviewed'] !== true) notReviewed.push(typeof record['id'] === 'string' ? record['id'] : path)
        }
        for (const [k, v] of Object.entries(record)) walk(v, `${path}.${k}`)
      }
    }
    const { issues: _issues, ...data } = content
    walk(data, 'content')
    expect(count).toBeGreaterThan(700)
    expect(notReviewed).toEqual([])
  })

  it('仮データ（900番台のID）は reviewed: false になっている', () => {
    const items = [...content.vocabulary, ...content.grammar, ...content.conversations, ...content.columns, ...content.hangulLessons, ...content.listening]
    const drafts = items.filter((item) => /_9\d\d$/.test(item.id))
    for (const item of drafts) expect(item.reviewed, item.id).toBe(false)
  })

  it('すべての単語・文法は、どこかのイベントで覚える段階に入っているか、単語のタップ（glosses の vocab・家具の vocab）で覚えられる', () => {
    // CONTENT_FORMAT 21-2：glosses の vocab でつないだ単語は、learn の段階で教えなくてもよい（窓の「覚える」で図鑑と復習に入る）
    // 家具の vocab（CONTENT_FORMAT 29）も、部屋を飾る画面で韓国語の名前を押すと、同じ窓で覚えられる
    const learned = new Set(content.events.flatMap((e) => e.steps.flatMap((s) => (s.type === 'learn' ? [...s.vocabulary, ...s.grammar] : []))))
    const tappable = new Set<string>()
    const collect = (value: unknown): void => {
      if (Array.isArray(value)) value.forEach(collect)
      else if (typeof value === 'object' && value !== null) {
        for (const [key, child] of Object.entries(value)) {
          if (key === 'glosses' && Array.isArray(child)) for (const g of child as { vocab?: string }[]) if (g.vocab !== undefined) tappable.add(g.vocab)
          collect(child)
        }
      }
    }
    collect([content.stories, content.conversations, content.readings])
    for (const f of content.furniture) if (f.vocab !== null) tappable.add(f.vocab)
    const missing = [...content.vocabulary, ...content.grammar].map((x) => x.id).filter((id) => !learned.has(id) && !tappable.has(id))
    expect(missing).toEqual([])
  })

  it('章末テストは、その章の会話の問題で受けられるようになり、問題数ぶんの問題のもとがある', () => {
    for (const test of content.chapterTests) {
      expect(chapterTurnIds(test.chapter, content.conversations).length, test.id).toBeGreaterThan(0)
      const keys = chapterTestKeys(test, { ...content, formKeysOf: (id) => formKeysOf(content.vocabulary.find((v) => v.id === id)) })
      expect(keys.length, test.id).toBeGreaterThanOrEqual(testSettings(test, content.balance).count)
    }
  })

  it('ハナ（friend）は、間違えた返事に明るく笑って反応する（CONTENT_FORMAT 10-4。表情は smile。選択の往復は正解・不正解がないので除く）', () => {
    const lines = content.conversations.flatMap((c) =>
      c.turns.flatMap((t, i) => (t.kind === 'decision' ? [] : (t.choices ?? [])).filter((ch) => ch.correct === false).flatMap((ch) => (ch.reply ?? []).map((line) => ({ where: `${c.id} 往復${i}`, line })))),
    )
    const friend = lines.filter(({ line }) => line.speaker === 'friend')
    expect(friend.length).toBeGreaterThan(0)
    for (const { where, line } of friend) expect(line.expression, `${where}：${line.korean}`).toBe('smile')
  })

  it('すべての会話は、どこかのイベントで使われている', () => {
    const used = new Set(content.events.flatMap((e) => e.steps.flatMap((s) => (s.type === 'conversation' ? [s.id] : []))))
    expect(content.conversations.map((c) => c.id).filter((id) => !used.has(id))).toEqual([])
  })

  it('すべてのコラムは、どこかのイベントで使われている', () => {
    const used = new Set(content.events.flatMap((e) => e.steps.flatMap((s) => (s.type === 'column' ? [s.id] : []))))
    expect(content.columns.map((c) => c.id).filter((id) => !used.has(id))).toEqual([])
  })

  it('すべてのおはなしは、どこかのイベントで使われている', () => {
    const used = new Set(content.events.flatMap((e) => e.steps.flatMap((s) => (s.type === 'story' ? [s.id] : []))))
    expect(content.stories.map((st) => st.id).filter((id) => !used.has(id))).toEqual([])
  })

  it('仮データ（900番台のID）のおはなしは reviewed: false になっている', () => {
    for (const st of content.stories.filter((x) => /_9\d\d$/.test(x.id))) expect(st.reviewed, st.id).toBe(false)
  })

  it('キャラクターのテーマカラーの上の文字は、読みやすさの基準（コントラスト比4.5以上）を満たす', () => {
    for (const c of content.characters) {
      if (c.themeColor === undefined) continue
      expect(contrastRatio(c.themeColor, readableTextOn(c.themeColor)), c.id).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('前提のないイベントが、最初にいる施設に1つ以上ある（はじめからで進められる）', () => {
    expect(content.events.some((e) => e.requires.length === 0 && e.location === content.balance.startLocation)).toBe(true)
  })
})

describe('教材の件数（第26章まで）', () => {
  it('単語615・文法51・会話97・イベント132・おはなし99・読み物24・リスニング119・コラム26・ドリル30・章末テスト26・家具71', () => {
    expect({
      vocabulary: content.vocabulary.length,
      grammar: content.grammar.length,
      conversations: content.conversations.length,
      events: content.events.length,
      stories: content.stories.length,
      readings: content.readings.length,
      listening: content.listening.length,
      columns: content.columns.length,
      drills: content.drills.length,
      chapterTests: content.chapterTests.length,
      furniture: content.furniture.length,
    }).toEqual({ vocabulary: 615, grammar: 51, conversations: 97, events: 132, stories: 99, readings: 24, listening: 119, columns: 26, drills: 30, chapterTests: 26, furniture: 71 })
  })

  it('第11章で足したもの（Phase 8 区切り1）：服屋の店員 백준영（立ち絵）、場面の背景 clothes_shop、服屋の品物の絵、色と服・位置の図の絵', () => {
    const clerk = findCharacter('clothes_clerk')
    expect(clerk?.name).toEqual({ korean: '백준영', pronunciation: 'ペクチュニョン', reviewed: true })
    expect(clerk?.themeColor).toBe('#C97C8E')
    expect(figureOf(clerk)).toBe('portrait')
    expect(Object.keys(assets.characters['clothes_clerk'] ?? {}).sort()).toEqual(['normal', 'smile', 'troubled'])
    // 施設の staff にはしない（会話と注文の相手だけ）
    expect(content.locations.some((l) => l.staff === 'clothes_clerk')).toBe(false)
    expect(assets.backgrounds['clothes_shop']).toBeDefined()
    for (const key of ['long_padding', 'muffler', 'gloves', 'beanie']) expect(assets.menu[key], key).toBeDefined()
    for (const key of ['position', 'colors', 'clothes']) expect(assets.figures[key], key).toBeDefined()
    const drill = content.drills.find((d) => d.id === 'drill_013')
    expect(drill?.figures?.map((f) => (f.type === 'image' ? f.image : f.type))).toEqual(['colors', 'clothes'])
  })

  it('第11章の服屋：駅のイベント event_045〜047 で背景を clothes_shop に切り替える。注文 order_004 は event_047 の中だけ（eventOnly。区切り0 の Q で B）', () => {
    const background = (id: string) => content.events.find((e) => e.id === id)?.steps.filter((s) => s.type === 'background').map((s) => (s.type === 'background' ? s.id : ''))
    for (const id of ['event_045', 'event_046', 'event_047']) {
      expect(content.events.find((e) => e.id === id)?.location, id).toBe('station')
      expect(background(id), id).toEqual(['clothes_shop'])
    }
    expect(content.orders.find((o) => o.id === 'order_004')).toMatchObject({ kind: 'shop', location: 'station', character: 'clothes_clerk', menu: 'menu_004', eventOnly: true })
    // 第18章のコンビニの注文 order_007 も、event_086 の中だけ（同じ棚の order_002 と、施設の画面に2つ並ばないように。区切り3 の Q2 の A）。
    // 第20章の市場の注文 order_008 も、event_097 の中だけ（施設の画面の注文は第7章の order_003 のまま。区切り5）
    expect(content.orders.filter((o) => o.eventOnly === true).map((o) => o.id)).toEqual(['order_004', 'order_007', 'order_008'])
    expect(content.events.filter((e) => e.steps.some((s) => s.type === 'order' && s.id === 'order_004')).map((e) => e.id)).toEqual(['event_047'])
  })

  it('第12章で足したもの（Phase 8 区切り2）：大きなカフェ（繁華街の施設。店員 이수아 が立つ。曲はカフェ）、背景・品物の絵・反対の言葉の図の絵', () => {
    const staff = findCharacter('big_cafe_staff')
    expect(staff?.name).toEqual({ korean: '이수아', pronunciation: 'イスア', reviewed: true })
    expect(staff?.themeColor).toBe('#9B8EC4')
    expect(figureOf(staff)).toBe('portrait')
    expect(Object.keys(assets.characters['big_cafe_staff'] ?? {}).sort()).toEqual(['normal', 'smile', 'troubled'])
    expect(findLocation('big_cafe')).toMatchObject({ nameJa: '大きなカフェ', district: 'downtown', bgm: 'cafe', staff: 'big_cafe_staff' })
    expect(backgroundImage('big_cafe')).toBeDefined()
    for (const key of ['hot_chocolate', 'iced_tea', 'strawberry_smoothie', 'chocolate_cake', 'bagel', 'sandwich']) expect(assets.menu[key], key).toBeDefined()
    expect(assets.figures['opposites']).toBeDefined()
    const drill = content.drills.find((d) => d.id === 'drill_014')
    expect(drill?.figures?.map((f) => (f.type === 'image' ? f.image : f.type))).toEqual(['opposites'])
  })

  it('第12章の大きなカフェ：駅のイベント event_050 で開き（背景を big_cafe にして話す）、注文 order_005 は施設の画面からも注文し直せる（eventOnly なし）', () => {
    expect(content.events.find((e) => e.id === 'event_050')).toMatchObject({ location: 'station', unlocks: ['big_cafe'] })
    const steps = content.events.find((e) => e.id === 'event_050')?.steps ?? []
    const bg = steps.findIndex((s) => s.type === 'background' && s.id === 'big_cafe')
    const conv = steps.findIndex((s) => s.type === 'conversation' && s.id === 'big_cafe_001')
    expect(bg).toBeGreaterThanOrEqual(0)
    expect(conv).toBeGreaterThan(bg)
    const order = content.orders.find((o) => o.id === 'order_005')
    expect(order).toMatchObject({ location: 'big_cafe', character: 'big_cafe_staff', menu: 'menu_005' })
    expect(order?.kind).toBeUndefined()
    expect(order?.eventOnly).toBeUndefined()
  })

  it('第13章で足したもの（Phase 8 区切り3）：病院（繁華街の施設。医師 최은정 が立つ。曲は本屋）、受付（名札だけ）、場面の背景 hospital_lobby、体の具合の図の絵', () => {
    const doctor = findCharacter('doctor')
    expect(doctor?.name).toEqual({ korean: '최은정', pronunciation: 'チェウンジョン', reviewed: true })
    expect(doctor?.themeColor).toBe('#4979A5')
    expect(figureOf(doctor)).toBe('portrait')
    expect(Object.keys(assets.characters['doctor'] ?? {}).sort()).toEqual(['normal', 'smile', 'troubled'])
    expect(figureOf(findCharacter('receptionist'))).toBe('silhouette')
    expect(findCharacter('receptionist')?.roleJa).toBe('病院の受付')
    expect(findLocation('hospital')).toMatchObject({ nameJa: '病院', district: 'downtown', bgm: 'bookstore', staff: 'doctor' })
    for (const key of ['hospital', 'hospital_lobby']) expect(backgroundImage(key), key).toBeDefined()
    expect(assets.figures['symptoms']).toBeDefined()
    const drill = content.drills.find((d) => d.id === 'drill_015')
    expect(drill?.figures?.map((f) => (f.type === 'image' ? f.image : f.type))).toEqual(['symptoms'])
  })

  it('第13章の病院：駅のイベント event_056 で開き（背景を hospital_lobby にして受付と話す）、event_057 は病院の診察室。病院に注文はない', () => {
    expect(content.events.find((e) => e.id === 'event_056')).toMatchObject({ location: 'station', unlocks: ['hospital'] })
    const steps = content.events.find((e) => e.id === 'event_056')?.steps ?? []
    const bg = steps.findIndex((s) => s.type === 'background' && s.id === 'hospital_lobby')
    const conv = steps.findIndex((s) => s.type === 'conversation' && s.id === 'hospital_001')
    expect(bg).toBeGreaterThanOrEqual(0)
    expect(conv).toBeGreaterThan(bg)
    expect(content.events.find((e) => e.id === 'event_057')?.location).toBe('hospital')
    expect(content.orders.filter((o) => o.location === 'hospital')).toEqual([])
  })

  it('第14章で足したもの（Phase 8 区切り4）：場面の背景 snow_park（event_062 でおはなしのあと切り替えてハナと話す）、一枚絵 snack_bouquet（story_047）、天気の図の絵', () => {
    expect(backgroundImage('snow_park')).toBeDefined()
    expect(cgImage('snack_bouquet')).toBeDefined()
    expect(assets.figures['weather']).toBeDefined()
    const steps = content.events.find((e) => e.id === 'event_062')?.steps ?? []
    expect(content.events.find((e) => e.id === 'event_062')?.location).toBe('park')
    const story = steps.findIndex((s) => s.type === 'story' && s.id === 'story_046')
    const bg = steps.findIndex((s) => s.type === 'background' && s.id === 'snow_park')
    const conv = steps.findIndex((s) => s.type === 'conversation' && s.id === 'park_004')
    expect(story).toBeGreaterThanOrEqual(0)
    expect(bg).toBeGreaterThan(story)
    expect(conv).toBeGreaterThan(bg)
    // 公園のふだんの背景は変えない
    expect(backgroundImage('park')).not.toBe(backgroundImage('snow_park'))
    const drill = content.drills.find((d) => d.id === 'drill_016')
    expect(drill?.figures?.map((f) => (f.type === 'image' ? f.image : f.type))).toEqual(['weather'])
  })

  it('第15章で足したもの（Phase 8 区切り5）：ソウル駅の駅員 김동현（立ち絵。施設には立たない）、場面の背景 seoul_station・ktx。基本ドリル drill_017 は図なし', () => {
    const staff = findCharacter('station_staff')
    expect(staff?.name).toEqual({ korean: '김동현', pronunciation: 'キムドンヒョン', reviewed: true })
    expect(staff?.roleJa).toBe('ソウル駅の駅員')
    expect(staff?.themeColor).toBe('#2E6F7E')
    expect(figureOf(staff)).toBe('portrait')
    expect(Object.keys(assets.characters['station_staff'] ?? {}).sort()).toEqual(['normal', 'smile', 'troubled'])
    expect(content.locations.some((l) => l.staff === 'station_staff')).toBe(false)
    for (const key of ['seoul_station', 'ktx']) expect(backgroundImage(key), key).toBeDefined()
    // 駅のふだんの背景は変えない
    expect(backgroundImage('station')).not.toBe(backgroundImage('seoul_station'))
    const drill = content.drills.find((d) => d.id === 'drill_017')
    expect(drill?.titleJa).toBe('できる・しなければ・から〜まで')
    expect(drill?.figures).toBeUndefined()
  })

  it('第15章のソウル駅：event_069 はおはなしのあと背景を seoul_station にしてから駅員と2つ話す。event_072 はおはなしのあと背景を ktx にしてからハナと話し、章を終える', () => {
    const steps = (id: string) => content.events.find((e) => e.id === id)?.steps ?? []
    const at = (id: string, type: string, key: string) => steps(id).findIndex((s) => s.type === type && 'id' in s && s.id === key)
    expect(content.events.find((e) => e.id === 'event_069')?.location).toBe('station')
    expect(at('event_069', 'story', 'story_050')).toBe(0)
    expect(at('event_069', 'background', 'seoul_station')).toBe(1)
    expect(at('event_069', 'conversation', 'station_004')).toBeGreaterThan(1)
    expect(at('event_069', 'conversation', 'station_005')).toBeGreaterThan(at('event_069', 'conversation', 'station_004'))
    // 間で背景を戻さない
    expect(steps('event_069').filter((s) => s.type === 'background')).toHaveLength(1)
    expect(content.events.find((e) => e.id === 'event_072')?.location).toBe('station')
    expect(at('event_072', 'story', 'story_052')).toBe(0)
    expect(at('event_072', 'background', 'ktx')).toBe(1)
    expect(at('event_072', 'conversation', 'station_006')).toBeGreaterThan(1)
    expect(steps('event_072').at(-1)?.type).toBe('chapterEnd')
  })

  it('第9章で足したもの：薬局（繁華街）・薬剤師・場面の背景 subway と downtown・効果音 subway・図の絵 body の絵と音がある', () => {
    expect(findLocation('pharmacy')).toMatchObject({ nameJa: '薬局', district: 'downtown', bgm: 'bookstore', staff: 'pharmacist' })
    for (const key of ['pharmacy', 'subway', 'downtown']) expect(assets.backgrounds[key], key).toBeDefined()
    expect(assets.figures['body']).toBeDefined()
    expect(audioAssets.sfx.subway).toBeDefined()
    expect(content.events.find((e) => e.id === 'event_034')?.unlocks).toEqual(['pharmacy'])
  })

  it('第9章の直し（GAME_SPEC v2.19）：薬剤師 오윤재 に名前と立ち絵（3つの表情）、体のドリルの図1は顔のアップの絵 face', () => {
    const pharmacist = findCharacter('pharmacist')
    expect(pharmacist?.name).toEqual({ korean: '오윤재', pronunciation: 'オユンジェ', reviewed: true })
    expect(pharmacist?.themeColor).toBe('#4A4E55')
    expect(figureOf(pharmacist)).toBe('portrait')
    expect(Object.keys(assets.characters['pharmacist'] ?? {}).sort()).toEqual(['normal', 'smile', 'troubled'])
    expect(assets.figures['face']).toBeDefined()
    const drill = content.drills.find((d) => d.id === 'drill_012')
    expect(drill?.figures?.map((f) => (f.type === 'image' ? f.image : f.type))).toEqual(['face', 'body'])
  })

  it('第10章で足したもの：ポジャンマチャ（繁華街。市場のおかみが立つ。曲は市場の曲を使い回す）の背景と、テントの所のマップの札。event_042 で開く', () => {
    expect(findLocation('pocha')).toMatchObject({ nameJa: 'ポジャンマチャ', district: 'downtown', bgm: 'market', staff: 'market_vendor' })
    expect(backgroundImage('pocha')).toBeDefined()
    // 繁華街のマップの左下の、オレンジのテントが並ぶ所（駅の出口の札とは重ならない）
    const area = findLocation('pocha')?.mapArea
    expect(area).toEqual({ x: 2, y: 61, w: 39, h: 14 })
    const exit = content.districts.find((d) => d.id === 'downtown')?.exits[0]?.mapArea
    expect((area?.y ?? 0) + (area?.h ?? 0)).toBeLessThanOrEqual(exit?.y ?? 0)
    expect(content.events.find((e) => e.id === 'event_042')).toMatchObject({ location: 'market', unlocks: ['pocha'] })
    // ほかのイベントでは開かない
    expect(content.events.filter((e) => e.unlocks?.includes('pocha')).map((e) => e.id)).toEqual(['event_042'])
  })

  it('第10章の好きな順の訪問（案A）：event_038〜041 は event_037 だけが前提で、別々の施設。お祝い event_042 は4つすべてが前提で、もう開いている市場で始め、背景をポジャンマチャにする', () => {
    const find = (id: string) => content.events.find((e) => e.id === id)
    const visits = ['event_038', 'event_039', 'event_040', 'event_041']
    for (const id of visits) {
      expect(find(id)?.requires, id).toEqual(['event_037'])
      expect(find(id)?.unlocks, id).toBeUndefined()
    }
    expect(new Set(visits.map((id) => find(id)?.location)).size).toBe(4)
    expect(find('event_042')?.requires).toEqual(visits)
    expect(find('event_042')?.steps[0]).toEqual({ type: 'background', id: 'pocha' })
    expect(content.stories.find((s) => s.id === 'story_031')?.beats.some((b) => b.type === 'scene' && b.background === 'pocha')).toBe(true)
    // 会話 market_005（ハナ）・market_006（薬剤師）は、市場の会話で、ポジャンマチャの場面
    for (const id of ['market_005', 'market_006']) expect(content.conversations.find((c) => c.id === id)?.location, id).toBe('market')
    expect(find('event_043')?.requires).toEqual(['event_042'])
  })

  it('スジンへの訪問 event_040 は、第6章 event_021 と同じく玄関（entrance）で話し、会話のあとで部屋（home）に戻る（区切り7 のあとの直し）', () => {
    const steps = content.events.find((e) => e.id === 'event_040')?.steps ?? []
    const talk = steps.findIndex((s) => s.type === 'conversation' && s.id === 'home_010')
    expect(steps[talk - 1]).toEqual({ type: 'background', id: 'entrance' })
    expect(steps[talk + 1]).toEqual({ type: 'background', id: 'home' })
  })
})

describe('家具と部屋（Phase 4 区切り3）', () => {
  it('家具は71点（カタログ48点・節目専用4点・物語でもらう19点。第4章でお菓子のかご furniture_022、第5章でギター furniture_023・写真の額 furniture_024、第6章で勉強机 furniture_025・地球儀 furniture_026、第7章で灯ろう furniture_027・つぼ furniture_028、第8章でカレンダー furniture_029・ござ furniture_030、第9章でクマのぬいぐるみ furniture_031・薬箱 furniture_032、第10章で花びん furniture_033・コートハンガー furniture_034、第11章でスノードーム furniture_035・電気ストーブ furniture_036、第12章でコーヒーミル furniture_037・黒板 furniture_038、第13章でゆず茶 furniture_039・温水マット furniture_040、第14章で雪だるま furniture_041・ガーランド furniture_042・ツリー furniture_043、第15章で列車の模型 furniture_044・スーツケース furniture_045、第16章で座布団 furniture_046・波の絵の額 furniture_047、第17章で映画のポスター furniture_048・ポップコーンの機械 furniture_049、第18章でトイレットペーパーの包み furniture_050・花柄のラグ furniture_051、第19章で絵本と本のかご furniture_052・韓国の地図 furniture_053、第20章で桜色の手編みの敷物 furniture_054・桜の枝を挿した大きなつぼ furniture_055、第21章で布団3つ furniture_056〜058・カーテン3つ furniture_059〜061〔キルトと水色のカーテンはもらう〕、第22章でヨッの缶 furniture_062〔もらう〕・TOPIK の問題集の山 furniture_063、第23章で除湿機 furniture_064・額に入れた成績表 furniture_065〔もらう〕、第24章で扇風機 furniture_066・竹夫人 furniture_067、第25章で떡살 furniture_068〔もらう〕・応援うちわ furniture_069、第26章で紅葉色のラグ furniture_070〔もらう〕・ハンビョルのペンライト furniture_071 を足した）。どの場所にも、カタログで買える家具がある', () => {
    expect(content.furniture).toHaveLength(71)
    expect(content.furniture.filter((f) => f.milestone === null && f.giftEvent === undefined)).toHaveLength(48)
    expect(content.furniture.filter((f) => f.giftEvent !== undefined).map((f) => f.id)).toEqual(['furniture_024', 'furniture_031', 'furniture_033', 'furniture_035', 'furniture_037', 'furniture_039', 'furniture_042', 'furniture_045', 'furniture_046', 'furniture_050', 'furniture_051', 'furniture_052', 'furniture_054', 'furniture_056', 'furniture_059', 'furniture_062', 'furniture_065', 'furniture_068', 'furniture_070'])
    // 布団・カーテンの場所（kind が cover。Phase 10）は、第21章のあとに並ぶので除く
    for (const slot of content.balance.room.slots.filter((s) => s.kind !== 'cover')) {
      // 物語とつながる家具（afterEvent）・物語でもらう家具（giftEvent）でなく、最初から並ぶ家具
      expect(content.furniture.some((f) => f.slot === slot.id && f.milestone === null && f.afterEvent === undefined && f.giftEvent === undefined), slot.id).toBe(true)
    }
  })

  it('物語とつながる家具：お菓子のかごは event_014（第4章）、ギターは event_018（第5章）のあとでカタログに並ぶ。写真の額は買わずに event_020 を終えたときにもらう（GAME_SPEC 6-3）', () => {
    const find = (id: string) => content.furniture.find((f) => f.id === id)
    expect(find('furniture_022')?.afterEvent).toBe('event_014')
    expect(find('furniture_023')).toMatchObject({ afterEvent: 'event_018', price: 250, level: 5 })
    expect(find('furniture_024')).toMatchObject({ giftEvent: 'event_020', price: null, level: null, milestone: null })
  })

  it('物語とつながる家具（第6章）：地球儀は event_022（絵本を読んだあと）、勉強机は event_024（先生とふり返り）のあとでカタログに並ぶ', () => {
    const find = (id: string) => content.furniture.find((f) => f.id === id)
    expect(find('furniture_025')).toMatchObject({ afterEvent: 'event_024', slot: 'floor_left', image: 'desk', vocab: 'vocab_162' })
    expect(find('furniture_026')).toMatchObject({ afterEvent: 'event_022', slot: 'window', image: 'globe', vocab: 'vocab_163' })
  })

  it('物語とつながる家具（第7章）：つぼは event_027（市場で食べたあと）、灯ろうは event_028（先生とふり返り）のあとでカタログに並ぶ', () => {
    const find = (id: string) => content.furniture.find((f) => f.id === id)
    expect(find('furniture_027')).toMatchObject({ afterEvent: 'event_028', slot: 'window', image: 'lantern', vocab: 'vocab_188' })
    expect(find('furniture_028')).toMatchObject({ afterEvent: 'event_027', slot: 'floor_right', image: 'jar', vocab: 'vocab_189' })
  })

  it('物語とつながる家具（第8章）：ござは event_031（ジフンが漢江のピクニックをすすめたあと）、カレンダーは event_032（先生とふり返り）のあとでカタログに並ぶ', () => {
    const find = (id: string) => content.furniture.find((f) => f.id === id)
    expect(find('furniture_029')).toMatchObject({ afterEvent: 'event_032', slot: 'wall_left', image: 'calendar', vocab: 'vocab_208' })
    expect(find('furniture_030')).toMatchObject({ afterEvent: 'event_031', slot: 'rug', image: 'picnic_mat', vocab: 'vocab_209' })
  })

  it('第9章の家具：クマのぬいぐるみは買わずに event_035（薬局のあと）を終えたときにもらう。薬箱は event_036（先生とふり返り）のあとでカタログに並ぶ。どちらも部屋の絵がある', () => {
    const find = (id: string) => content.furniture.find((f) => f.id === id)
    expect(find('furniture_031')).toMatchObject({ giftEvent: 'event_035', price: null, level: null, milestone: null, slot: 'floor_right', image: 'teddy_bear', vocab: 'vocab_236' })
    expect(find('furniture_032')).toMatchObject({ afterEvent: 'event_036', price: 150, level: 8, slot: 'wall_right', image: 'medicine_box', vocab: 'vocab_237' })
    for (const key of ['teddy_bear', 'medicine_box']) {
      expect(assets.furniture[key], key).toBeDefined()
      expect(assets.roomFurniture[key], key).toBeDefined()
    }
  })

  it('第10章の家具：花びんは買わずに event_042（ポジャンマチャのお祝い）を終えたときにもらう。コートハンガーは event_043（先生と最後のふり返り）のあとでカタログに並ぶ。どちらも部屋の絵がある', () => {
    const find = (id: string) => content.furniture.find((f) => f.id === id)
    expect(find('furniture_033')).toMatchObject({ giftEvent: 'event_042', price: null, level: null, milestone: null, slot: 'window', image: 'flower_vase', vocab: 'vocab_258' })
    expect(find('furniture_034')).toMatchObject({ afterEvent: 'event_043', price: 220, level: 8, slot: 'floor_left', image: 'coat_rack', vocab: 'vocab_259' })
    for (const key of ['flower_vase', 'coat_rack']) {
      expect(assets.furniture[key], key).toBeDefined()
      expect(assets.roomFurniture[key], key).toBeDefined()
    }
  })

  it('第11章の家具：スノードームは買わずに event_047（服屋のあと）を終えたときにもらう。電気ストーブは event_048（先生とふり返り）のあとでカタログに並ぶ。どちらも部屋の絵がある', () => {
    const find = (id: string) => content.furniture.find((f) => f.id === id)
    expect(find('furniture_035')).toMatchObject({ giftEvent: 'event_047', price: null, level: null, milestone: null, slot: 'window', image: 'snow_globe', vocab: 'vocab_284' })
    expect(find('furniture_036')).toMatchObject({ afterEvent: 'event_048', price: 240, level: 9, slot: 'floor_right', image: 'heater', vocab: 'vocab_285' })
    for (const key of ['snow_globe', 'heater']) {
      expect(assets.furniture[key], key).toBeDefined()
      expect(assets.roomFurniture[key], key).toBeDefined()
    }
  })

  it('第12章の家具：コーヒーミルは買わずに event_053（ジフンのカフェ）を終えたときにもらう。黒板は event_054（家でふり返り）のあとでカタログに並ぶ。どちらも部屋の絵がある', () => {
    const find = (id: string) => content.furniture.find((f) => f.id === id)
    expect(find('furniture_037')).toMatchObject({ giftEvent: 'event_053', price: null, level: null, milestone: null, slot: 'window', image: 'coffee_mill', vocab: 'vocab_311' })
    expect(find('furniture_038')).toMatchObject({ afterEvent: 'event_054', price: 260, level: 9, slot: 'wall_left', image: 'chalkboard', vocab: 'vocab_312' })
    for (const key of ['coffee_mill', 'chalkboard']) {
      expect(assets.furniture[key], key).toBeDefined()
      expect(assets.roomFurniture[key], key).toBeDefined()
    }
  })

  it('第13章の家具：ゆず茶は買わずに event_058（薬局のあと、ハナが置いていく）を終えたときにもらう。名前は第3章の 유자차。温水マットは event_060 のあとでカタログに並ぶ。どちらも部屋の絵がある', () => {
    const find = (id: string) => content.furniture.find((f) => f.id === id)
    expect(find('furniture_039')).toMatchObject({ giftEvent: 'event_058', price: null, level: null, milestone: null, slot: 'window', image: 'yuja_tea', vocab: 'vocab_054' })
    expect(find('furniture_040')).toMatchObject({ afterEvent: 'event_060', price: 280, level: 9, slot: 'rug', image: 'onsu_mat', vocab: 'vocab_336' })
    for (const key of ['yuja_tea', 'onsu_mat']) {
      expect(assets.furniture[key], key).toBeDefined()
      expect(assets.roomFurniture[key], key).toBeDefined()
    }
  })

  it('第14章の家具：雪だるまは event_062、ツリーは event_066 のあとでカタログに並ぶ。ガーランドは買わずに event_064（スジンがくれる）を終えたときにもらう。どれも部屋の絵がある', () => {
    const find = (id: string) => content.furniture.find((f) => f.id === id)
    expect(find('furniture_041')).toMatchObject({ afterEvent: 'event_062', price: 150, level: 9, slot: 'window', image: 'snowman', vocab: 'vocab_344' })
    expect(find('furniture_042')).toMatchObject({ giftEvent: 'event_064', price: null, level: null, milestone: null, slot: 'wall_right', image: 'garland', vocab: 'vocab_358' })
    expect(find('furniture_043')).toMatchObject({ afterEvent: 'event_066', price: 300, level: 9, slot: 'floor_right', image: 'christmas_tree', vocab: 'vocab_359' })
    for (const key of ['snowman', 'garland', 'christmas_tree']) {
      expect(assets.furniture[key], key).toBeDefined()
      expect(assets.roomFurniture[key], key).toBeDefined()
    }
  })

  it('第15章の家具：列車の模型は event_069（ソウル駅で切符を買ったあと）のあとでカタログに並ぶ。名前は 기차（vocab_372）。スーツケースは買わずに event_070（スジンがくれる）を終えたときにもらう。どちらも部屋の絵がある', () => {
    const find = (id: string) => content.furniture.find((f) => f.id === id)
    expect(find('furniture_044')).toMatchObject({ afterEvent: 'event_069', price: 280, level: 9, slot: 'floor_left', image: 'train_model', vocab: 'vocab_372' })
    expect(find('furniture_045')).toMatchObject({ giftEvent: 'event_070', price: null, level: null, milestone: null, slot: 'floor_right', image: 'suitcase', vocab: 'vocab_382' })
    for (const key of ['train_model', 'suitcase']) {
      expect(assets.furniture[key], key).toBeDefined()
      expect(assets.roomFurniture[key], key).toBeDefined()
    }
  })

  it('第16章の家具：座布団は買わずに event_078（帰る日の朝、おばあさんがくれる）を終えたときにもらう（床（左手前）。名前は 방석 vocab_405）。波の絵の額は event_077（ハナと海辺）のあとでカタログに並ぶ（Lv.10・300。名前は 바다 vocab_381）。どちらも部屋の絵がある', () => {
    const find = (id: string) => content.furniture.find((f) => f.id === id)
    expect(find('furniture_046')).toMatchObject({ giftEvent: 'event_078', price: null, level: null, milestone: null, slot: 'floor_left', image: 'bangseok', vocab: 'vocab_405' })
    expect(find('furniture_047')).toMatchObject({ afterEvent: 'event_077', price: 300, level: 10, slot: 'wall_left', image: 'wave_painting', vocab: 'vocab_381' })
    for (const key of ['bangseok', 'wave_painting']) {
      expect(assets.furniture[key], key).toBeDefined()
      expect(assets.roomFurniture[key], key).toBeDefined()
    }
  })

  it('どの家具にも、韓国語の名前（確認済みの名詞）がある。観葉植物と鉢植え・本棚2つ・ラグ3つ・ポスター2つ（ソウルのポスターと映画のポスター。第17章）・つぼ2つ（第7章のつぼと第20章の桜の枝を挿した大きなつぼ）は同じ単語。第21章の布団・カーテンは、キルトが 이불、ほかは色・柄の名前', () => {
    for (const f of content.furniture) {
      const v = content.vocabulary.find((x) => x.id === f.vocab)
      expect(v?.reviewed, f.id).toBe(true)
      expect(v?.partOfSpeech, f.id).toBe('noun')
    }
    const shared = (vocab: string) => content.furniture.filter((f) => f.vocab === vocab).map((f) => f.id)
    expect(shared('vocab_070')).toEqual(['furniture_007', 'furniture_014'])
    expect(shared('vocab_072')).toEqual(['furniture_009', 'furniture_012'])
    expect(shared('vocab_077')).toEqual(['furniture_016', 'furniture_017', 'furniture_020'])
    expect(shared('vocab_065')).toEqual(['furniture_002', 'furniture_048'])
    expect(shared('vocab_189')).toEqual(['furniture_028', 'furniture_055'])
    expect(new Set(content.furniture.map((f) => f.vocab)).size).toBe(65)
  })

  it('節目専用の家具は 7・30・50・100 日（docs/PHASE4_HOME_PLAN.md）', () => {
    expect(content.furniture.filter((f) => f.milestone !== null).map((f) => [f.id, f.milestone])).toEqual([
      ['furniture_018', 7],
      ['furniture_019', 30],
      ['furniture_020', 50],
      ['furniture_021', 100],
    ])
  })

  it('引っ越しは第1章のお隣さんへのあいさつ（event_001）を終えたら。そのあとの先生とのふり返り（event_006）は新しい部屋', () => {
    expect(content.balance.room.movedInAfter).toBe('event_001')
    expect(content.events.find((e) => e.id === 'event_006')?.requires).toContain('event_001')
  })

  it('第1章のおはなしの自宅の場面：story_002・story_003 は引っ越したばかりの部屋、story_004 からは自宅', () => {
    const homes = (id: string) => content.stories.find((s) => s.id === id)?.beats.flatMap((b) => (b.type === 'scene' && b.background !== undefined ? [b.background] : [])) ?? []
    expect(homes('story_002')).toContain('home_moving')
    expect(homes('story_003')).toContain('home_moving')
    expect(homes('story_004')).toContain('home')
    expect(homes('story_004')).not.toContain('home_moving')
  })
})

describe('おはなしの一枚絵と場所の BGM（GAME_SPEC v2.13）', () => {
  /** おはなしの中の一枚絵のキー（消す指定 null は除く） */
  const cgKeys = (storyId: string) =>
    (content.stories.find((s) => s.id === storyId)?.beats ?? []).flatMap((b) => (b.type === 'scene' && typeof b.image === 'string' ? [b.image] : []))

  it('一枚絵は第3〜5章に1枚ずつ（クロッフル・ハナさんのお菓子・コン）。どれも画像があり、おはなしの中で消している', () => {
    expect(cgKeys('story_008')).toEqual(['croffle'])
    expect(cgKeys('story_010')).toEqual(['hana_snacks'])
    expect(cgKeys('story_016')).toEqual(['kong'])
    for (const key of ['croffle', 'hana_snacks', 'kong']) expect(cgImage(key), key).toBeDefined()
    for (const id of ['story_008', 'story_010', 'story_016']) {
      const images = (content.stories.find((s) => s.id === id)?.beats ?? []).flatMap((b) => (b.type === 'scene' && b.image !== undefined ? [b.image] : []))
      expect(images.at(-1), id).toBeNull()
    }
  })

  it('コンに会うおはなし（story_016）は event_018 のはじめ。犬の声が2回鳴る', () => {
    const event = content.events.find((e) => e.id === 'event_018')
    expect(event?.steps[0]).toEqual({ type: 'story', id: 'story_016' })
    const story = content.stories.find((s) => s.id === 'story_016')
    expect(story?.beats.filter((b) => b.type === 'sfx' && b.id === 'dog')).toHaveLength(2)
  })

  it('コンビニと公園は、その場所の曲。施設の曲には、どれも音のファイルがある', () => {
    expect(content.locations.find((l) => l.id === 'convenience_store')?.bgm).toBe('convenience_store')
    expect(content.locations.find((l) => l.id === 'park')?.bgm).toBe('park')
    for (const l of content.locations) if (l.bgm !== undefined) expect(audioAssets.bgm[l.bgm], l.id).toBeDefined()
  })
})

describe('第6章：本屋・駅・絵本（Phase 5 区切り3）', () => {
  it('一枚絵：story_017 で2階の絵本コーナー（cg_picture_book_corner）を出し、おはなしの中で消している', () => {
    const images = (content.stories.find((s) => s.id === 'story_017')?.beats ?? []).flatMap((b) => (b.type === 'scene' && b.image !== undefined ? [b.image] : []))
    expect(images[0]).toBe('picture_book_corner')
    expect(images.at(-1)).toBeNull()
    expect(cgImage('picture_book_corner')).toBeDefined()
  })

  it('本屋と駅には背景と曲がある。絵本を読むときの曲もある', () => {
    for (const id of ['bookstore', 'station']) {
      expect(backgroundImage(id), id).toBeDefined()
      expect(content.locations.find((l) => l.id === id)?.bgm, id).toBe(id)
    }
    expect(audioAssets.bgm.book).toBeDefined()
  })

  it('絵本は確認済み（reviewed: true）で、どのページにも絵がある。表紙は1ページ目の絵', () => {
    expect(content.books.map((b) => b.id)).toEqual(['book_001', 'book_002'])
    for (const book of content.books) {
      expect(book.reviewed, book.id).toBe(true)
      expect(book.cover, book.id).toBe(book.pages[0]?.image)
      for (const page of book.pages) {
        const image = bookImage(page.image)
        expect(image, page.image).toBeDefined()
        // 横長 4:3
        if (image !== undefined) expect(Math.abs(image.width / image.height - 4 / 3), page.image).toBeLessThan(0.02)
      }
    }
    expect(Object.keys(assets.books).sort()).toEqual(content.books.flatMap((b) => b.pages.map((p) => p.image)).sort())
  })

  it('絵本 book_001 は、本屋のイベント event_022 で、おはなし story_017 のあとに読む', () => {
    const steps = content.events.find((e) => e.id === 'event_022')?.steps ?? []
    const story = steps.findIndex((st) => st.type === 'story' && st.id === 'story_017')
    expect(story).toBeGreaterThanOrEqual(0)
    expect(steps[story + 1]).toEqual({ type: 'book', id: 'book_001' })
  })

  it('名札だけの人物：通行人（立ち絵なし）。本屋の店員は第7章で名前と立ち絵を足した。会話 bookstore_001・bookstore_002 の相手', () => {
    expect(content.characters.find((c) => c.id === 'passerby')?.name).toBeUndefined()
    expect(content.characters.find((c) => c.id === 'bookstore_clerk')?.name).toEqual({ korean: '서현우', pronunciation: 'ソヒョヌ', reviewed: true })
    expect(content.conversations.find((c) => c.id === 'bookstore_001')?.character).toBe('bookstore_clerk')
    expect(content.conversations.find((c) => c.id === 'bookstore_002')?.character).toBe('passerby')
  })
})

describe('第7章：繁華街の地区・市場・おかみ（Phase 5 区切り4）', () => {
  it('地区は「家の近く」「繁華街」「釜山」（第16章で足した）。どれにもマップの絵がある。繁華街には家の近くへ戻る地下鉄の駅の出口、釜山には家の近くへ戻る釜山駅の出口がある', () => {
    expect(content.districts.map((d) => [d.id, d.nameJa])).toEqual([
      ['town', '家の近く'],
      ['downtown', '繁華街'],
      ['busan', '釜山'],
    ])
    expect(content.districts.find((d) => d.id === 'busan')?.exits.map((e) => [e.nameJa, e.to])).toEqual([['釜山駅（ソウルへ）', 'town']])
    for (const d of content.districts) expect(assets.maps[d.map], d.id).toBeDefined()
    expect(content.districts.find((d) => d.id === 'downtown')?.exits.map((e) => e.to)).toEqual(['town'])
  })

  it('第6章までの施設は家の近く。市場は繁華街で、event_025（駅でハナと待ち合わせ）で開く（第9章で薬局、第10章でポジャンマチャ、第12章で大きなカフェ、第13章で病院、第17章で映画館を、繁華街に足した）', () => {
    expect(content.locations.filter((l) => l.district === 'downtown').map((l) => l.id)).toEqual(['market', 'pharmacy', 'pocha', 'big_cafe', 'hospital', 'cinema'])
    expect(content.events.find((e) => e.id === 'event_025')).toMatchObject({ location: 'station', unlocks: ['market'] })
  })

  it('市場には背景と曲がある。マップの札は、繁華街のマップのまん中の左', () => {
    const market = content.locations.find((l) => l.id === 'market')
    expect(market?.bgm).toBe('market')
    expect(backgroundImage('market')).toBeDefined()
    expect(market?.mapArea?.x).toBeLessThan(50)
    expect(market?.mapArea?.y).toBeGreaterThan(25)
    expect(market?.mapArea?.y).toBeLessThan(55)
  })

  it('おかみ（market_vendor）と本屋の店員には、名前・プロフィール・テーマカラーと、3つの表情の立ち絵がある', () => {
    for (const id of ['market_vendor', 'bookstore_clerk']) {
      const c = content.characters.find((x) => x.id === id)
      expect(c?.name?.reviewed, id).toBe(true)
      expect(c?.profileJa, id).toBeDefined()
      expect(c?.themeColor, id).toMatch(/^#[0-9A-F]{6}$/i)
      for (const e of ['normal', 'smile', 'troubled'] as const) expect(assets.characters[id]?.[e], `${id} ${e}`).toBeDefined()
    }
    expect(content.characters.find((c) => c.id === 'market_vendor')?.name).toEqual({ korean: '강미옥', pronunciation: 'カンミオク', reviewed: true })
  })

  it('一枚絵 tteokbokki（story_020）と、屋台のメニューの絵6つがある。効果音 sizzle の音がある', () => {
    expect(cgImage('tteokbokki')).toBeDefined()
    for (const key of ['tteokbokki', 'sundae', 'eomuk', 'gimbap', 'twigim', 'hotteok']) expect(assets.menu[key], key).toBeDefined()
    expect(audioAssets.sfx.sizzle).toBeDefined()
  })
})

describe('施設の画面に立つ人（区切り4 のあとの直し）', () => {
  const at = (locationId: string, eventId: string | undefined) =>
    personAtLocation(
      findLocation(locationId),
      eventId === undefined ? undefined : content.events.find((e) => e.id === eventId),
      findConversation,
      findCharacter,
    )

  it('次のイベントがその施設にあるとき（計画の一覧の表）', () => {
    const expected: Record<string, string | null> = {
      // 自宅：玄関・通りで話すイベントは、部屋に立たない
      event_001: null,
      event_007: null,
      event_021: null,
      event_002: 'cafe_staff',
      event_010: 'cafe_staff',
      event_013: 'store_clerk',
      event_014: 'store_clerk',
      event_015: 'store_clerk',
      event_018: 'friend',
      event_019: 'friend',
      event_022: 'bookstore_clerk',
      // 絵本を読み終えたあと：通りで話す通行人ではなく、本屋の店員
      event_023: 'bookstore_clerk',
      event_025: 'friend',
      event_026: 'market_vendor',
      event_027: 'friend',
      // 第8章：カフェでハナと約束を決める（ジフンはおはなしに出る）
      event_029: 'friend',
      event_030: 'friend',
      event_031: 'friend',
      // 第9章：市場の前の駅の出口（downtown）から市場（market）に戻ってハナと話す。駅で話す通行人は名札だけなので立たない
      event_034: 'friend',
      // 薬局の薬剤師（2026-12-09 に名前と立ち絵を付けた）
      event_035: 'pharmacist',
      // 第10章：好きな順の訪問（それぞれの施設の人）。スジンへの訪問 event_040 は event_021 と同じく玄関で話すので、部屋に立たない（区切り7 のあとの直し）
      event_038: 'cafe_staff',
      event_039: 'store_clerk',
      event_040: null,
      event_041: 'market_vendor',
      // お祝いは最初に背景をポジャンマチャに切り替えるので、会話の相手（ハナ）ではなく市場のおかみ
      event_042: 'market_vendor',
      // 第11章：駅でハナと会ってから服屋へ（event_045）。event_046・047 は最初に背景を服屋に切り替えるので、駅の画面には立たない（駅に staff はいない）
      event_045: 'friend',
      // 第12章：event_050 は駅で始まり、背景を大きなカフェに切り替えてから話すので、駅の画面には立たない。event_051 は注文の前に店員と話す
      event_051: 'big_cafe_staff',
      event_052: 'friend',
      event_053: 'cafe_staff',
      // 第13章：event_056 は駅で始まり、背景を待合室に切り替えてから受付（名札だけ）と話すので、駅の画面には立たない。event_059 はカフェでハナにお礼
      event_057: 'doctor',
      event_058: 'pharmacist',
      event_059: 'friend',
      // 第14章：雪の公園（event_062）は、おはなしのあと背景を切り替えてから話すので、公園の画面には立たない。event_064 は部屋に来たスジン
      event_063: 'store_clerk',
      event_064: 'neighbor',
      event_065: 'friend',
      // 第15章：ソウル駅（event_069）・KTX（event_072）は、おはなしのあと背景を切り替えてから話すので、駅の画面には立たない。event_068 はカフェでハナ、event_070 は部屋に来たスジン
      event_068: 'friend',
      event_070: 'neighbor',
      // 第16章：おばあさんの家（event_073・075・078 は会話の相手、event_074 は会話がないので働いている人）は、どれもおばあさん。魚市場（event_076）は会話の相手のおばあさん（店の人は名札だけ）、海辺（event_077）はハナ
      event_073: 'grandmother',
      event_074: 'grandmother',
      event_075: 'grandmother',
      event_076: 'grandmother',
      event_077: 'friend',
      event_078: 'grandmother',
      // 第17章：event_079 は部屋に来たハナ（先生はおはなしのビデオ通話だけ）、映画館（event_080・081）は映画館の人、event_082 はカフェでハナ。event_083 は会話がなく、自宅には働いている人がいない
      event_079: 'friend',
      event_080: 'cinema_staff',
      event_081: 'cinema_staff',
      event_082: 'friend',
      // 第18章：event_085 は最初に背景を玄関に切り替えてからスジンと話すので、部屋に立たない（区切り3 の Q1 の A）。event_086 はコンビニのソヨン、
      // event_087 は部屋を整えるハナ、event_088 は最初の会話の相手のスジン（おはなしではハナが先に来ているが、決まりどおり）。event_084・089 は会話がない
      event_086: 'store_clerk',
      event_087: 'friend',
      event_088: 'neighbor',
      // 第19章：event_090 は部屋に遊びに来るハナ（先生はおはなしのビデオ通話だけ）、event_091 は本屋のヒョヌ（先生と会うのは本屋の前。おはなしの中）、
      // event_092 はカフェで先生（先生が施設の画面に立つのは初めて。区切り4 の計画で開発者が承認）。event_093 は会話がない
      event_090: 'friend',
      event_091: 'bookstore_clerk',
      event_092: 'teacher',
      // 第20章：event_095 はカフェのジフン、event_097 は市場のおかみ。event_096 は最初に背景を玄関に切り替えてからスジンと話すので部屋に立たない（第18章の event_085 と同じ）。
      // event_098 はおはなしのあと背景を桜の公園に切り替えてから話すので、公園の画面には立たない（第15章のソウル駅と同じ。おばあさんはおはなしの中で立つ。区切り5 の計画で開発者が承認）。event_094・099 は会話がない
      event_095: 'cafe_staff',
      event_097: 'market_vendor',
      // 第21章：市場（event_101）はおかみと話す。event_102 は最初に背景を布団屋に切り替えるので、市場の画面には働いているおかみが立つ（区切り1 の計画のとおり）。
      // event_103 は模様替えをするハナ。event_104 は最初に背景を玄関に切り替えてからスジンと話すので部屋に立たない。event_100・105 は会話がない
      event_101: 'market_vendor',
      event_102: 'market_vendor',
      event_103: 'friend',
      // 第22章：event_107 は最初に背景を玄関に切り替えてからハナと話すので部屋に立たない。event_108 は背景を地下鉄・試験会場に切り替えてから係の人と話すので、駅の画面には立たない。
      // event_109 はカフェのジフン。event_106・110 は会話がない
      event_109: 'cafe_staff',
      // 第23章：event_113 はコンビニのソヨン、event_115 はカフェのジフン。event_112 は背景を地下鉄・雨の繁華街に切り替えるので駅の画面には立たない。
      // event_114 は背景を玄関に切り替えてからハナと話すので部屋に立たない。event_111・116 は会話がない
      event_113: 'store_clerk',
      event_115: 'cafe_staff',
      // 第24章：event_118 はカフェのジフン。event_119 は最初に背景を参鶏湯の店に切り替えてから店の人（名札だけ）と話すので、市場の画面には働いているおかみが立つ（第21章の event_102 と同じ）。
      // event_120 は背景を夜の漢江に切り替えてからハンビョルと話すので、公園の画面には立たない（公園には働いている人がいない）。event_117・121 は会話がない
      event_118: 'cafe_staff',
      event_119: 'market_vendor',
      // 第25章：event_123 はカフェのジフン。event_124 はソウル駅（駅員とは話さず、おはなしで KTX に切り替える）なので立たない。
      // event_125・127 はおばあさんの家のおばあさん、event_126 は釜山の海辺のハナ（会話のあとで背景をおばあさんの家に切り替える）。event_122 は会話がない
      event_123: 'cafe_staff',
      event_125: 'grandmother',
      event_126: 'friend',
      event_127: 'grandmother',
      // 第26章：event_129 はカフェのジフン、event_130 は市場のおかみさん。event_131 はスジン（会話 home_023 の相手。朝、ハナが来る前から部屋に立つ。今の決まりのまま。区切り6 の Q4 の A）、
      // event_132 はハナ（会話 home_024）。event_128・133 は会話がない（先生とはビデオ通話のおはなし）
      event_129: 'cafe_staff',
      event_130: 'market_vendor',
      event_131: 'neighbor',
      event_132: 'friend',
    }
    for (const e of content.events) expect(at(e.location, e.id), e.id).toBe(expected[e.id] ?? null)
  })

  it('次のイベントがその施設にないとき（ほかの施設が次・全部終えた）は、働いている人', () => {
    const staff = Object.fromEntries(content.locations.map((l) => [l.id, at(l.id, undefined)]))
    expect(staff).toEqual({ home: null, cafe: 'cafe_staff', convenience_store: 'store_clerk', bookstore: 'bookstore_clerk', park: null, station: null, market: 'market_vendor', pharmacy: 'pharmacist', pocha: 'market_vendor', big_cafe: 'big_cafe_staff', hospital: 'doctor', cinema: 'cinema_staff', grandma_house: 'grandmother', busan_beach: null, fish_market: null })
  })

  it('名札だけの人物は、名前のない人物。放送は声だけ', () => {
    const nameOnly = content.characters.filter((c) => figureOf(c) !== 'portrait').map((c) => [c.id, figureOf(c)])
    expect(nameOnly).toEqual([
      ['taxi_driver', 'silhouette'],
      ['airport_staff', 'silhouette'],
      ['announcement', 'none'],
      ['passerby', 'silhouette'],
      ['receptionist', 'silhouette'],
      ['fish_vendor', 'silhouette'],
      ['bedding_vendor', 'silhouette'],
      ['exam_staff', 'silhouette'],
      ['restaurant_staff', 'silhouette'],
    ])
    expect(content.characters.find((c) => c.id === 'announcement')?.roleJa).toBe('放送')
  })
})

describe('第2部（Phase 8）の準備', () => {
  it('すべてのイベントを終えたときの言葉は、ゲームに入っているいちばん後ろの章の allDoneJa（Q5。第26章まで入った今は第26章の言葉。第3部と初級を閉じる章なので、続きの章を約束しない。第10〜25章の言葉は残す）', () => {
    expect(allDoneText(content.chapters, content.events)).toBe('韓国に来て1年。初級の韓国語を、ひととおり学びました！好きな場所で、いつでも遊び直せます')
    expect(content.chapters.find((c) => c.chapter === 25)?.allDoneJa).toBe('ハンビョルのデビューが決まりました！続きの章は準備中です。好きな場所で遊び直せます')
    expect(content.chapters.find((c) => c.chapter === 24)?.allDoneJa).toBe('ハンビョルのライブを見に行きました！続きの章は準備中です。好きな場所で遊び直せます')
    expect(content.chapters.find((c) => c.chapter === 23)?.allDoneJa).toBe('TOPIK 2級に合格しました！続きの章は準備中です。好きな場所で遊び直せます')
    expect(content.chapters.find((c) => c.chapter === 22)?.allDoneJa).toBe('初めての TOPIK を受けました！続きの章は準備中です。好きな場所で遊び直せます')
    expect(content.chapters.find((c) => c.chapter === 21)?.allDoneJa).toBe('布団とカーテンを替えて、部屋が新しくなりました！続きの章は準備中です。好きな場所で遊び直せます')
    expect(content.chapters.find((c) => c.chapter === 20)?.allDoneJa).toBe('韓国に来て半年。桜の下で、みんなとこれまでをふり返りました！好きな場所で、いつでも遊び直せます')
    expect(content.chapters.find((c) => c.chapter === 19)?.allDoneJa).toBe('先生に会って、これまでとこれからのことを話しました！続きの章は準備中です。好きな場所で遊び直せます')
    expect(content.chapters.find((c) => c.chapter === 18)?.allDoneJa).toBe('友だちを家に招いて、引っ越し祝いをしました！続きの章は準備中です。好きな場所で遊び直せます')
    expect(content.chapters.find((c) => c.chapter === 17)?.allDoneJa).toBe('映画館でなくした財布が、見つかりました！続きの章は準備中です。好きな場所で遊び直せます')
    expect(content.chapters.find((c) => c.chapter === 16)?.allDoneJa).toBe('釜山でお正月を過ごしました！続きの章は準備中です。好きな場所で遊び直せます')
    expect(content.chapters.find((c) => c.chapter === 15)?.allDoneJa).toBe('釜山行きの KTX に乗りました！旅の続きは準備中です。好きな場所で遊び直せます')
    expect(content.chapters.find((c) => c.chapter === 14)?.allDoneJa).toBe('第14章までクリアしました！続きの章は準備中です。好きな場所で遊び直せます')
    expect(content.chapters.find((c) => c.chapter === 13)?.allDoneJa).toBe('第13章までクリアしました！続きの章は準備中です。好きな場所で遊び直せます')
    expect(content.chapters.find((c) => c.chapter === 12)?.allDoneJa).toBe('第12章までクリアしました！続きの章は準備中です。好きな場所で遊び直せます')
    expect(content.chapters.find((c) => c.chapter === 11)?.allDoneJa).toBe('第11章までクリアしました！続きの章は準備中です。好きな場所で遊び直せます')
    expect(content.chapters.find((c) => c.chapter === 10)?.allDoneJa).toBe('ソウルでの1か月をクリアしました！続きの章は準備中です。好きな場所で遊び直せます')
  })

  type Area = { x: number; y: number; w: number; h: number }
  const overlaps = (a: Area, b: Area) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
  const inside = (a: Area) => a.x >= 0 && a.y >= 0 && a.x + a.w <= 100 && a.y + a.h <= 100

  // 第2部で足す施設の札の位置（Phase 8 の計画。繁華街のマップの絵の建物に合わせた。施設は、その章の教材が届いた区切りで locations.json に入れる）
  const planned: Record<string, Area> = {
    big_cafe: { x: 55, y: 36, w: 40, h: 20 }, // 市場の右の、テラスにパラソルのあるガラスの建物（第12章）
    hospital: { x: 60, y: 6, w: 37, h: 24 }, // 右上の白い大きな建物（入口に屋根）（第13章）
    cinema: { x: 3, y: 4, w: 42, h: 22 }, // 左上のフィルムの飾りの建物（第17章。Phase 9）
  }

  it('第2部で足す施設（big_cafe・hospital・cinema）の札の位置は、繁華街のほかの札と重ならず、マップの外にはみ出さない', () => {
    const downtown = content.districts.find((d) => d.id === 'downtown')
    const others: [string, Area][] = [
      ...content.locations.flatMap((l): [string, Area][] => (l.district === 'downtown' && l.mapArea !== undefined && !(l.id in planned) ? [[l.id, l.mapArea]] : [])),
      ...(downtown?.exits ?? []).map((e): [string, Area] => [e.nameJa, e.mapArea]),
    ]
    const entries = Object.entries(planned)
    for (const [id, area] of entries) {
      expect(inside(area), id).toBe(true)
      for (const [other, otherArea] of others) expect(overlaps(area, otherArea), `${id} と ${other}`).toBe(false)
      for (const [id2, area2] of entries) if (id2 !== id) expect(overlaps(area, area2), `${id} と ${id2}`).toBe(false)
      // locations.json に入れたら、計画の位置と同じにする（変えるときはここも直す）
      const added = findLocation(id)
      if (added !== undefined) expect(added).toMatchObject({ district: 'downtown', mapArea: area })
    }
  })
})

describe('釜山の地区（Phase 9 第16章。GAME_SPEC 6-1・CONTENT_FORMAT 31-4）', () => {
  type Area = { x: number; y: number; w: number; h: number }
  const overlaps = (a: Area, b: Area) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
  const inside = (a: Area) => a.x >= 0 && a.y >= 0 && a.x + a.w <= 100 && a.y + a.h <= 100

  it('施設はおばあさんの家・海辺・魚市場。曲は自宅・公園の使い回しと、魚市場の曲（市場の曲のはじめの調理の音を切った版。区切り2）。立つのはおばあさんだけ', () => {
    expect(content.locations.filter((l) => l.district === 'busan').map((l) => [l.id, l.nameJa, l.bgm, l.staff ?? null])).toEqual([
      ['grandma_house', 'おばあさんの家', 'home', 'grandmother'],
      ['busan_beach', '海辺', 'park', null],
      ['fish_market', '魚市場', 'fish_market', null],
    ])
    // 繁華街の市場とポジャンマチャは、今の市場の曲のまま
    expect(findLocation('market')?.bgm).toBe('market')
    expect(findLocation('pocha')?.bgm).toBe('market')
    // 魚市場の曲は、市場の曲より16秒短い（16秒から176秒まで）
    expect(audioAssets.bgm['fish_market']?.duration).toBe(160)
    expect(audioAssets.bgm['market']?.duration).toBeGreaterThan(170)
  })

  it('第15章の最後のイベント（event_072。KTX）で、おばあさんの家が開く', () => {
    expect(content.events.find((e) => e.id === 'event_072')).toMatchObject({ chapter: 15, unlocks: ['grandma_house'] })
  })

  it('札の位置は、マップの絵の建物に合わせた所（絵を見て決めた）。たがいに重ならず、マップの外にはみ出さない', () => {
    const busan = content.districts.find((d) => d.id === 'busan')
    const areas: [string, Area][] = [
      ...content.locations.flatMap((l): [string, Area][] => (l.district === 'busan' && l.mapArea !== undefined ? [[l.id, l.mapArea]] : [])),
      ...(busan?.exits ?? []).map((e): [string, Area] => [e.nameJa, e.mapArea]),
    ]
    expect(areas).toEqual([
      ['grandma_house', { x: 56, y: 35, w: 32, h: 13 }], // 右のまん中の、海に面した坂の赤い屋根と庭のある家（家は横 66〜88％。幅375 で「目標」の付いた札が右の端で切れないよう、範囲を左に広げて札のまん中を寄せた）
      ['busan_beach', { x: 2, y: 22, w: 44, h: 20 }], // 上の左の弓の形の砂浜
      ['fish_market', { x: 10, y: 48, w: 48, h: 15 }], // 左のまん中の波の形の屋根の建物と、港の漁船
      ['釜山駅（ソウルへ）', { x: 33, y: 70, w: 56, h: 15 }], // いちばん下のまん中のガラスの駅舎
    ])
    for (const [id, area] of areas) {
      expect(inside(area), id).toBe(true)
      for (const [id2, area2] of areas) if (id2 !== id) expect(overlaps(area, area2), `${id} と ${id2}`).toBe(false)
    }
  })
})

describe('第16章（Phase 9 区切り1）', () => {
  const event = (id: string) => content.events.find((e) => e.id === id)

  it('おばあさんの家で始まり、event_075 で海辺と魚市場が開く。魚市場（event_076）と海辺（event_077）は好きな順で、event_078 は両方のあと', () => {
    expect(content.events.filter((e) => e.chapter === 16).map((e) => [e.id, e.location])).toEqual([
      ['event_073', 'grandma_house'],
      ['event_074', 'grandma_house'],
      ['event_075', 'grandma_house'],
      ['event_076', 'fish_market'],
      ['event_077', 'busan_beach'],
      ['event_078', 'grandma_house'],
    ])
    expect(event('event_073')).toMatchObject({ requires: ['event_072'] })
    expect(event('event_073')?.start).toBeUndefined()
    expect(event('event_075')?.unlocks).toEqual(['busan_beach', 'fish_market'])
    expect(event('event_076')?.requires).toEqual(['event_075'])
    expect(event('event_077')?.requires).toEqual(['event_075'])
    expect(event('event_078')?.requires).toEqual(['event_076', 'event_077'])
  })

  it('釜山駅に着く場面（story_053）は KTX の背景からおばあさんの家の背景へ、帰り（story_056）はおばあさんの家から KTX へ。新しい場面の背景は使わない', () => {
    const backgrounds = (id: string) => content.stories.find((st) => st.id === id)?.beats.flatMap((b) => (b.type === 'scene' && b.background !== undefined ? [b.background] : []))
    expect(backgrounds('story_053')).toEqual(['ktx', 'grandma_house'])
    expect(backgrounds('story_056')).toEqual(['grandma_house', 'ktx'])
    expect(backgrounds('story_057')).toEqual(['home'])
  })

  it('一枚絵 busan_sea（KTX の窓から見える海）は、story_053 のはじめの KTX の背景のすぐあとに出し、車内放送のすぐあとで消す（区切り2 で足した）', () => {
    const beats = content.stories.find((st) => st.id === 'story_053')?.beats ?? []
    const shown = beats.findIndex((b) => b.type === 'scene' && b.image === 'busan_sea')
    const hidden = beats.findIndex((b) => b.type === 'scene' && b.image === null)
    expect(beats[shown - 1]).toEqual({ type: 'scene', background: 'ktx' })
    expect(beats[hidden - 1]).toMatchObject({ type: 'line', speaker: 'announcement' })
    expect(hidden).toBeGreaterThan(shown)
    expect(cgImage('busan_sea')).toBeDefined()
  })

  it('おばあさん（박순자。立ち絵あり）と魚市場の店の人（名札だけ）', () => {
    const grandmother = findCharacter('grandmother')
    expect(grandmother?.name).toEqual({ korean: '박순자', pronunciation: 'パクスンジャ', reviewed: true })
    expect(grandmother?.themeColor).toBe('#A0522D')
    expect(contrastRatio('#FFFFFF', '#A0522D')).toBeGreaterThanOrEqual(4.5)
    for (const e of ['normal', 'smile', 'troubled'] as const) expect(assets.characters['grandmother']?.[e], e).toBeDefined()
    expect(findCharacter('fish_vendor')).toEqual({ id: 'fish_vendor', roleJa: '魚市場の店の人' })
  })

  it('文法カード grammar_032（尊敬の形。分かれ道の図と表）・grammar_033（〜네요。分かれ道の図と比べる図）は吹き出しの形', () => {
    const figures = (id: string) => content.grammar.find((g) => g.id === id)?.bubbles?.flatMap((b) => (b.figures ?? []).map((f) => f.type))
    expect(figures('grammar_032')).toEqual(['branch', 'table'])
    expect(figures('grammar_033')).toEqual(['branch', 'compare'])
    for (const id of ['grammar_032', 'grammar_033']) expect(content.grammar.find((g) => g.id === id)?.answerNoteJa, id).toBeTruthy()
  })
})

describe('第17章（Phase 9 区切り2）', () => {
  const event = (id: string) => content.events.find((e) => e.id === id)

  it('自宅で始まり、event_079 で映画館が開く。映画館（event_080・081）→ カフェ（event_082）→ 自宅（event_083）の順', () => {
    expect(content.events.filter((e) => e.chapter === 17).map((e) => [e.id, e.location, e.requires])).toEqual([
      ['event_079', 'home', ['event_078']],
      ['event_080', 'cinema', ['event_079']],
      ['event_081', 'cinema', ['event_080']],
      ['event_082', 'cafe', ['event_081']],
      ['event_083', 'home', ['event_082']],
    ])
    expect(event('event_079')?.unlocks).toEqual(['cinema'])
  })

  it('映画館（cinema）は繁華街。ふだんの背景はロビー、曲は映画館の曲（区切り2 のあとで駅の曲から変えた）、立つ人は映画館の人。売店の注文（order_006）は eventOnly でないので、開いたあとも施設の画面から注文できる', () => {
    expect(findLocation('cinema')).toEqual({ id: 'cinema', nameJa: '映画館', district: 'downtown', mapArea: { x: 3, y: 4, w: 42, h: 22 }, bgm: 'cinema', staff: 'cinema_staff' })
    expect(backgroundImage('cinema')).toBeDefined()
    // 映画館の曲は、最後の和音の響きが消えかけるまで使う（0〜177秒。自動の位置 171秒では響きの途中で切れる）
    expect(audioAssets.bgm['cinema']?.duration).toBe(177)
    const order = content.orders.find((o) => o.id === 'order_006')
    expect(order).toMatchObject({ location: 'cinema', character: 'cinema_staff', menu: 'menu_006' })
    expect(order?.eventOnly).toBeUndefined()
    const menu = content.menus.find((m) => m.id === 'menu_006')
    expect(menu?.items.map((i) => [i.key, i.display, i.price, i.image])).toEqual([
      ['popcorn', 'showcase', 6000, 'popcorn'],
      ['cola', 'showcase', 3000, 'cola_cup'],
      ['hot_dog', 'showcase', 5500, 'hot_dog'],
      ['butter_squid', 'showcase', 5000, 'butter_squid'],
    ])
    for (const key of ['popcorn', 'cola_cup', 'hot_dog', 'butter_squid']) expect(assets.menu[key], key).toBeDefined()
  })

  it('映画館の人（조성민。立ち絵あり）', () => {
    const staff = findCharacter('cinema_staff')
    expect(staff?.name).toEqual({ korean: '조성민', pronunciation: 'チョソンミン', reviewed: true })
    expect(staff?.themeColor).toBe('#2D6A4F')
    expect(contrastRatio('#FFFFFF', '#2D6A4F')).toBeGreaterThanOrEqual(4.5)
    expect(figureOf(staff)).toBe('portrait')
    for (const e of ['normal', 'smile', 'troubled'] as const) expect(assets.characters['cinema_staff']?.[e], e).toBeDefined()
  })

  it('一枚絵 cinema_screen は story_060 のはじめ（ロビーの背景のすぐあと。場内は一枚絵だけで見せる）に出し、映画が終わる前に消してロビーに戻る。上映室の背景は作らない', () => {
    const beats = content.stories.find((st) => st.id === 'story_060')?.beats ?? []
    expect(beats[0]).toEqual({ type: 'scene', background: 'cinema' })
    expect(beats[1]).toEqual({ type: 'scene', image: 'cinema_screen' })
    const hidden = beats.findIndex((b) => b.type === 'scene' && b.image === null)
    expect(hidden).toBeGreaterThan(1)
    expect(beats.flatMap((b) => (b.type === 'scene' && b.background !== undefined ? [b.background] : []))).toEqual(['cinema'])
    expect(cgImage('cinema_screen')).toBeDefined()
  })

  it('おはなし story_058・061 は先生とのビデオ通話で、効果音 call が鳴る', () => {
    for (const id of ['story_058', 'story_061']) {
      const beats = content.stories.find((st) => st.id === id)?.beats ?? []
      expect(beats.some((b) => b.type === 'sfx' && b.id === 'call'), id).toBe(true)
    }
  })

  it('文法カード grammar_034（〜고 있어요。つなぐ図と比べる図）・grammar_035（動詞の連体形。表と比べる図）は吹き出しの形', () => {
    const figures = (id: string) => content.grammar.find((g) => g.id === id)?.bubbles?.flatMap((b) => (b.figures ?? []).map((f) => f.type))
    expect(figures('grammar_034')).toEqual(['formation', 'compare'])
    expect(figures('grammar_035')).toEqual(['table', 'compare'])
    for (const id of ['grammar_034', 'grammar_035']) expect(content.grammar.find((g) => g.id === id)?.answerNoteJa, id).toBeTruthy()
  })

  it('第17章の家具：映画のポスター（右の壁）とポップコーンの機械（床の右）は、event_082（カフェでハナと映画の話）のあとでカタログに並ぶ（Lv.10）。どちらも部屋の絵がある', () => {
    const find = (id: string) => content.furniture.find((f) => f.id === id)
    expect(find('furniture_048')).toMatchObject({ afterEvent: 'event_082', price: 320, level: 10, slot: 'wall_right', image: 'movie_poster', vocab: 'vocab_065' })
    expect(find('furniture_049')).toMatchObject({ afterEvent: 'event_082', price: 340, level: 10, slot: 'floor_right', image: 'popcorn_machine', vocab: 'vocab_412' })
    for (const key of ['movie_poster', 'popcorn_machine']) {
      expect(assets.furniture[key], key).toBeDefined()
      expect(assets.roomFurniture[key], key).toBeDefined()
    }
  })

  it('基本ドリル drill_019「〜しています」がある', () => {
    expect(content.drills.find((d) => d.id === 'drill_019')?.titleJa).toBe('「〜しています」')
  })
})

describe('第18章（Phase 9 区切り3）', () => {
  const event = (id: string) => content.events.find((e) => e.id === id)

  it('第18章は自宅とコンビニだけ（新しい施設・人物・背景はない）。章の言葉', () => {
    expect([...new Set(content.events.filter((e) => e.chapter === 18).map((e) => e.location))]).toEqual(['home', 'convenience_store'])
    expect(content.chapters.find((c) => c.chapter === 18)).toMatchObject({ titleJa: '家に友達を招く', goalJa: '人を招いて、条件や理由を言いながらもてなせる。' })
  })

  it('story_065 の乾杯の段は、グラスを合わせる効果音 toast（区切り3 の Q4 の A。Springin\' Sound Stock の「グラス乾杯2」）。toast の音があり、第18章では cup を使わない', () => {
    const sounds = (id: string) => (content.stories.find((st) => st.id === id)?.beats ?? []).flatMap((b) => (b.type === 'sfx' ? [b.id] : []))
    expect(sounds('story_065')).toContain('toast')
    const ch18Stories = ['story_062', 'story_063', 'story_064', 'story_065', 'story_066']
    for (const id of ch18Stories) expect(sounds(id), id).not.toContain('cup')
    expect(audioAssets.sfx.toast?.src).toMatch(/^audio\/sfx\/toast\.mp3\?v=/)
  })

  it('event_085（スジンさんの家の前）：はじめに背景を玄関にし、会話 home_014 のあとで部屋に戻ってから、案内の読み物を読む（区切り3 の Q1 の A。第10章の event_040 と同じ形）', () => {
    const steps = event('event_085')?.steps ?? []
    expect(steps.map((s) => (s.type === 'background' || s.type === 'conversation' || s.type === 'reading' ? `${s.type}:${s.id}` : s.type))).toEqual([
      'background:entrance',
      'message',
      'learn',
      'conversation:home_014',
      'background:home',
      'message',
      'reading:reading_016',
      'listening',
      'message',
    ])
  })

  it('コンビニの注文 order_007 は event_086 の中だけ（eventOnly）。品物の棚 menu_002 は第4章の order_002 と同じで、施設の画面から買い直せるのは order_002 だけ（区切り3 の Q2 の A）', () => {
    const order = content.orders.find((o) => o.id === 'order_007')
    expect(order).toMatchObject({ chapter: 18, kind: 'shop', location: 'convenience_store', character: 'store_clerk', menu: 'menu_002', eventOnly: true })
    expect(content.orders.find((o) => o.id === 'order_002')?.eventOnly).toBeUndefined()
    expect(content.orders.filter((o) => o.location === 'convenience_store' && o.eventOnly !== true).map((o) => o.id)).toEqual(['order_002'])
    expect(content.events.filter((e) => e.steps.some((s) => s.type === 'order' && s.id === 'order_007')).map((e) => e.id)).toEqual(['event_086'])
  })

  it('一枚絵 housewarming_table は story_065 で、ハナからラグをもらったあとに出し、乾杯の効果音とナレーションのあとで消す', () => {
    const beats = content.stories.find((st) => st.id === 'story_065')?.beats ?? []
    const shown = beats.findIndex((b) => b.type === 'scene' && b.image === 'housewarming_table')
    const hidden = beats.findIndex((b) => b.type === 'scene' && b.image === null)
    expect(shown).toBeGreaterThan(0)
    expect(hidden).toBeGreaterThan(shown)
    expect(beats.slice(0, shown).some((b) => b.type === 'line' && b.speaker === 'friend')).toBe(true)
    expect(beats.slice(shown, hidden).some((b) => b.type === 'sfx')).toBe(true)
    expect(cgImage('housewarming_table')).toBeDefined()
  })

  it('第18章の家具：トイレットペーパーの包み（床の左手前）と花柄のラグ（ラグ）は、どちらも event_088 を終えたときにもらう（1つのイベントで2点。CONTENT_FORMAT 29-2）。どちらも部屋の絵がある', () => {
    const find = (id: string) => content.furniture.find((f) => f.id === id)
    expect(find('furniture_050')).toMatchObject({ giftEvent: 'event_088', price: null, level: null, milestone: null, slot: 'floor_left', image: 'toilet_paper', vocab: 'vocab_438' })
    expect(find('furniture_051')).toMatchObject({ giftEvent: 'event_088', price: null, level: null, milestone: null, slot: 'rug', image: 'flower_rug', vocab: 'vocab_256' })
    for (const key of ['toilet_paper', 'flower_rug']) {
      expect(assets.furniture[key], key).toBeDefined()
      expect(assets.roomFurniture[key], key).toBeDefined()
    }
  })

  it('文法カード grammar_036（〜(으)면。分かれ道の図と比べる図）・grammar_037（〜(으)니까。分かれ道の図と比べる図）は吹き出しの形', () => {
    const figures = (id: string) => content.grammar.find((g) => g.id === id)?.bubbles?.flatMap((b) => (b.figures ?? []).map((f) => f.type))
    expect(figures('grammar_036')).toEqual(['branch', 'compare'])
    expect(figures('grammar_037')).toEqual(['branch', 'compare'])
    for (const id of ['grammar_036', 'grammar_037']) expect(content.grammar.find((g) => g.id === id)?.answerNoteJa, id).toBeTruthy()
  })

  it('案内の読み物 reading_016 は、主人公が送ったメッセージ（sent。区切り3 の Q3 の A）。ほかのメッセージの読み物は、受け取ったメッセージのまま（第20章のハナのメッセージ reading_018・第21章のハナの返事 reading_019・第24章のハナのメッセージ reading_022 も受け取ったもの）', () => {
    expect(content.readings.find((r) => r.id === 'reading_016')).toMatchObject({ style: 'message', sent: true })
    expect(content.readings.filter((r) => r.sent === true).map((r) => r.id)).toEqual(['reading_016'])
    expect(content.readings.filter((r) => r.style === 'message' && r.sent !== true).map((r) => r.id)).toEqual(['reading_006', 'reading_008', 'reading_009', 'reading_010', 'reading_018', 'reading_019', 'reading_022'])
  })

  it('基本ドリル drill_020「〜たら」がある（図なし）', () => {
    const drill = content.drills.find((d) => d.id === 'drill_020')
    expect(drill?.titleJa).toBe('「〜たら」')
    expect(drill?.figures).toBeUndefined()
  })
})

describe('Phase 9 の前の見直し（2026-12-27）', () => {
  it('文法カードの吹き出し（bubbles）と答えたあとの1文（answerNoteJa）は、長さの決まりの中（1つの吹き出しは3文・120字まで、見出しは12字まで、1枚に2〜6個。answerNoteJa は1文・60字まで。docs/CONTENT_FORMAT.md 22章）', () => {
    expect(content.grammar.flatMap((g) => grammarBubbleIssues(g))).toEqual([])
  })

  it('第2部の文法カード（grammar_021〜031。第10〜15章）は、吹き出しの形（bubbles）で書き、答えたあとの1文（answerNoteJa）がある（区切り2。第1部のカードは今までの形のまま）', () => {
    const part2 = Array.from({ length: 11 }, (_, i) => `grammar_0${21 + i}`)
    for (const id of part2) {
      const g = content.grammar.find((x) => x.id === id)
      expect(g, id).toBeDefined()
      expect(g?.bubbles?.length ?? 0, `${id} の吹き出し`).toBeGreaterThanOrEqual(2)
      expect(g?.answerNoteJa, `${id} の answerNoteJa`).toBeTruthy()
      expect(g?.explanation, `${id} の explanation`).toBeUndefined()
    }
  })

  it('第16章からの、物語の中でもらう家具は、床（左手前）かラグに置く（布団・カーテンは除く。それぞれの置き場所に置く。CONTENT_FORMAT 29-3。開発者が置き場所を指定した家具も除く）。同じ章で2点もらうときは別の場所（docs/CONTENT_FORMAT.md 29-2）', () => {
    // 開発者が置き場所を指定した家具（区切り2 の Q1 の A）。決まりの外にするのは、ここに理由つきで書いた家具だけ
    const designated: Record<string, string> = {
      furniture_062: '第22章のヨッの缶。開発者の指定（2027-01-01）で、床（左手前・右手前）とラグには置かず、窓のそば（window）。ふさがっていれば持ち物に入る',
      furniture_065: '第23章の額に入れた成績表。開発者の指定（2027-01-01）で、壁の右（wall_right。第5章の写真の額と同じ場所）。ふさがっていれば持ち物に入る',
      furniture_068: '第25章の떡살。開発者の指定（2027-01-02。区切り5 の Q2 の A）で、壁に掛けて飾る物なので壁の左（wall_left）。ふさがっていれば持ち物に入る',
    }
    const chapterOf = new Map(content.events.map((e) => [e.id, e.chapter]))
    const covers = new Set(content.balance.room.slots.filter((s) => s.kind === 'cover').map((s) => s.id))
    const gifts = content.furniture.flatMap((f) => (f.giftEvent === undefined || covers.has(f.slot) ? [] : [{ f, chapter: chapterOf.get(f.giftEvent) ?? 0 }])).filter((x) => x.chapter >= 16)
    for (const { f, chapter } of gifts) if (designated[f.id] === undefined) expect(['floor_left', 'rug'], `${f.id}（第${chapter}章）`).toContain(f.slot)
    expect(gifts.filter(({ f }) => designated[f.id] !== undefined).map(({ f }) => [f.id, f.slot])).toEqual([['furniture_062', 'window'], ['furniture_065', 'wall_right'], ['furniture_068', 'wall_left']])
    const byChapter = new Map<number, string[]>()
    for (const { f, chapter } of gifts) byChapter.set(chapter, [...(byChapter.get(chapter) ?? []), f.slot])
    for (const [chapter, slots] of byChapter) expect(new Set(slots).size, `第${chapter}章のもらう家具の場所`).toBe(slots.length)
  })
})

describe('第19章（Phase 9 区切り4）', () => {
  const event = (id: string) => content.events.find((e) => e.id === id)
  const beats = (id: string) => content.stories.find((st) => st.id === id)?.beats ?? []

  it('第19章は自宅・本屋・カフェだけ（新しい施設・人物・背景はない）。章の言葉', () => {
    expect([...new Set(content.events.filter((e) => e.chapter === 19).map((e) => e.location))]).toEqual(['home', 'bookstore', 'cafe'])
    expect(content.chapters.find((c) => c.chapter === 19)).toMatchObject({ titleJa: '先生に会う', goalJa: '経験や、これからしようと思うことを話せる。' })
  })

  it('story_068：本屋の前（背景 street）で、先生が立ち絵で場面に出る（電話の枠ではない）。最後のナレーション「本屋に入ると…」の前に本屋の中の背景にする（区切り4 の Q1 の A）', () => {
    const b = beats('story_068')
    expect(b[0]).toEqual({ type: 'scene', background: 'street' })
    expect(b.some((x) => x.type === 'scene' && x.character === 'teacher')).toBe(true)
    expect(b.some((x) => x.type === 'scene' && x.call !== undefined)).toBe(false)
    expect(b.some((x) => x.type === 'line' && x.speaker === 'teacher')).toBe(true)
    const last = b.length - 1
    expect(b[last]).toMatchObject({ type: 'narration' })
    expect(b[last - 1]).toEqual({ type: 'scene', background: 'bookstore' })
    expect(b.filter((x) => x.type === 'scene' && x.background !== undefined).map((x) => (x.type === 'scene' ? x.background : ''))).toEqual(['street', 'bookstore'])
  })

  it('先生の立ち絵（3つの表情）がある。先生は名前のある人物なので、場面・会話・施設の画面に立ち絵で出る', () => {
    expect(Object.keys(assets.characters['teacher'] ?? {}).sort()).toEqual(['normal', 'smile', 'troubled'])
    expect(figureOf(findCharacter('teacher'))).toBe('portrait')
  })

  it('先生との会話は cafe_020・cafe_021（カフェ。先生が会話の相手になるのは初めて）。event_092 で2つ続けて話す', () => {
    expect(content.conversations.filter((c) => c.character === 'teacher').map((c) => c.id)).toEqual(['cafe_020', 'cafe_021'])
    for (const id of ['cafe_020', 'cafe_021']) expect(findConversation(id)?.location, id).toBe('cafe')
    const steps = event('event_092')?.steps ?? []
    expect(steps.flatMap((s) => (s.type === 'conversation' ? [s.id] : []))).toEqual(['cafe_020', 'cafe_021'])
  })

  it('story_067 は先生とのビデオ通話（効果音 call）、story_070 はメッセージ（効果音 phone_message・画面の文字）。どちらも先生は立ち絵で出ない', () => {
    expect(beats('story_067').some((b) => b.type === 'scene' && b.call === 'teacher')).toBe(true)
    expect(beats('story_067').some((b) => b.type === 'sfx' && b.id === 'call')).toBe(true)
    expect(beats('story_070').some((b) => b.type === 'sfx' && b.id === 'phone_message')).toBe(true)
    expect(beats('story_070').some((b) => b.type === 'sign')).toBe(true)
    for (const id of ['story_067', 'story_070']) expect(beats(id).some((b) => b.type === 'scene' && b.character === 'teacher'), id).toBe(false)
  })

  it('story_069：一枚絵 cafe_topik を出して、最後に消す', () => {
    const images = beats('story_069').flatMap((b) => (b.type === 'scene' && b.image !== undefined ? [b.image] : []))
    expect(images).toEqual(['cafe_topik', null])
    expect(cgImage('cafe_topik')).toBeDefined()
  })

  it('2冊目の絵本 book_002「흥부와 놀부」：本屋の絵本で、表紙は heungbu_1。event_091 で、ヒョヌとの会話 bookstore_003 のあとに読む', () => {
    const book = content.books.find((b) => b.id === 'book_002')
    expect(book).toMatchObject({ chapter: 19, location: 'bookstore', cover: 'heungbu_1', title: { korean: '흥부와 놀부' } })
    expect(book?.pages.map((p) => p.image)).toEqual(Array.from({ length: 8 }, (_, i) => `heungbu_${i + 1}`))
    const steps = event('event_091')?.steps ?? []
    const talk = steps.findIndex((s) => s.type === 'conversation' && s.id === 'bookstore_003')
    expect(steps[talk + 1]).toEqual({ type: 'book', id: 'book_002' })
  })

  it('家具：絵本と本のかご（furniture_052）は event_092 でもらう（床の左手前）。韓国の地図（furniture_053）は event_093 のあと Lv.11・360コインで買える（壁の右）。どちらも部屋の絵がある', () => {
    const find = (id: string) => content.furniture.find((f) => f.id === id)
    expect(find('furniture_052')).toMatchObject({ giftEvent: 'event_092', slot: 'floor_left', image: 'book_basket', vocab: 'vocab_137', price: null, level: null })
    expect(find('furniture_053')).toMatchObject({ afterEvent: 'event_093', slot: 'wall_right', image: 'korea_map', vocab: 'vocab_463', price: 360, level: 11 })
    for (const key of ['book_basket', 'korea_map']) expect(assets.roomFurniture[key], key).toBeDefined()
    // レベル11の家具は、韓国の地図が初めて（第21章で Lv.11・12 の布団・カーテンを足した）
    expect(content.furniture.filter((f) => f.level !== null && f.level >= 11).map((f) => f.id)[0]).toBe('furniture_053')
  })

  it('案内の読み物 reading_017（TOPIK の申し込み。notice）・コラム column_019・基本ドリル「〜したことがある」（drill_021。15問・図はなし）', () => {
    expect(content.readings.find((r) => r.id === 'reading_017')?.style).toBe('notice')
    expect(content.columns.some((c) => c.id === 'column_019')).toBe(true)
    const drill = content.drills.find((d) => d.id === 'drill_021')
    expect(drill?.titleJa).toBe('「〜したことがある」')
    expect(drill?.items).toHaveLength(15)
    expect(drill?.figures).toBeUndefined()
  })

  it('選択肢にしない組 pair_021（읽어요／봐요）・pair_022（시험／토픽）', () => {
    const pairs = Object.fromEntries(content.confusables.map((p) => [p.id, [...p.words].sort()]))
    expect(pairs['pair_021']).toEqual(['vocab_196', 'vocab_448'])
    expect(pairs['pair_022']).toEqual(['vocab_453', 'vocab_454'])
  })

  it('第19章は先生と会って話したので、章の終わりのビデオ通話はない（最後のイベント event_093 の終わりは chapterEnd）', () => {
    const steps = event('event_093')?.steps ?? []
    expect(steps.at(-1)?.type).toBe('chapterEnd')
    const stories = steps.flatMap((s) => (s.type === 'story' ? [s.id] : []))
    for (const id of stories) expect(beats(id).some((b) => b.type === 'scene' && b.call !== undefined && b.call !== null), id).toBe(false)
  })
})

describe('第20章（Phase 9 区切り5）', () => {
  const event = (id: string) => content.events.find((e) => e.id === id)
  const beats = (id: string) => content.stories.find((st) => st.id === id)?.beats ?? []
  const backgroundsOf = (id: string) => (event(id)?.steps ?? []).flatMap((s) => (s.type === 'background' ? [s.id] : []))

  it('第20章は自宅・カフェ・市場・公園だけ（新しい施設・人物はない）。章の言葉（第2部の物語を閉じるので、続きの章を約束しない）', () => {
    expect([...new Set(content.events.filter((e) => e.chapter === 20).map((e) => e.location))]).toEqual(['home', 'cafe', 'market', 'park'])
    expect(content.chapters.find((c) => c.chapter === 20)).toMatchObject({
      titleJa: '韓国生活半年',
      goalJa: 'これまでの表現を組み合わせて、思い出やできるようになったことを話せる。',
      allDoneJa: '韓国に来て半年。桜の下で、みんなとこれまでをふり返りました！好きな場所で、いつでも遊び直せます',
    })
    expect(content.chapters.find((c) => c.chapter === 20)?.allDoneJa).not.toContain('準備中')
  })

  it('好きな順の3つの訪問：event_095（カフェ）・096（家の前）・097（市場）は event_094 のあとならどれからでも。event_098（公園）は3つを終えてから', () => {
    for (const id of ['event_095', 'event_096', 'event_097']) expect(event(id)?.requires, id).toEqual(['event_094'])
    expect(event('event_098')?.requires).toEqual(['event_095', 'event_096', 'event_097'])
    expect(event('event_099')?.requires).toEqual(['event_098'])
  })

  it('event_096 は背景を家の前（entrance）にしてスジンと話し、自宅に戻す（第10・18章と同じ）', () => {
    expect(backgroundsOf('event_096')).toEqual(['entrance', 'home'])
  })

  it('場面の背景 cherry_park（桜の公園）は event_098 の中だけ。おはなし story_072・073 も cherry_park。公園のふだんの背景は park のまま', () => {
    expect(content.events.filter((e) => e.steps.some((s) => s.type === 'background' && s.id === 'cherry_park')).map((e) => e.id)).toEqual(['event_098'])
    expect(event('event_098')?.location).toBe('park')
    const steps = event('event_098')?.steps ?? []
    expect(steps[0]).toEqual({ type: 'story', id: 'story_072' })
    expect(steps[1]).toEqual({ type: 'background', id: 'cherry_park' })
    for (const id of ['story_072', 'story_073']) expect(beats(id)[0], id).toEqual({ type: 'scene', background: 'cherry_park' })
    expect(assets.backgrounds['cherry_park']).toBeDefined()
    expect(backgroundImage('park')).not.toBe(backgroundImage('cherry_park'))
  })

  it('story_072：ハナのおばあさんが桜の公園で場面に立つ（立ち絵）。一枚絵 cherry_picnic を出して、ナレーションのあとで消す', () => {
    const b = beats('story_072')
    expect(b.some((x) => x.type === 'scene' && x.character === 'grandmother')).toBe(true)
    expect(b.some((x) => x.type === 'scene' && x.call !== undefined)).toBe(false)
    expect(figureOf(findCharacter('grandmother'))).toBe('portrait')
    const images = b.flatMap((x) => (x.type === 'scene' && x.image !== undefined ? [x.image] : []))
    expect(images).toEqual(['cherry_picnic', null])
    expect(cgImage('cherry_picnic')).toBeDefined()
  })

  it('会話：cafe_022（ジフン）・home_018（スジン）・market_007（おかみ）・park_005（おばあさん。公園）・park_006（ハナ）', () => {
    const talks = Object.fromEntries(['cafe_022', 'home_018', 'market_007', 'park_005', 'park_006'].map((id) => [id, [findConversation(id)?.location, findConversation(id)?.character]]))
    expect(talks).toEqual({
      cafe_022: ['cafe', 'cafe_staff'],
      home_018: ['home', 'neighbor'],
      market_007: ['market', 'market_vendor'],
      park_005: ['park', 'grandmother'],
      park_006: ['park', 'friend'],
    })
  })

  it('市場の注文 order_008 は event_097 の中だけ（eventOnly）。施設の画面の注文は第7章の order_003 のまま', () => {
    expect(content.orders.find((o) => o.id === 'order_008')).toMatchObject({ location: 'market', character: 'market_vendor', menu: 'menu_003', eventOnly: true })
    expect(content.events.filter((e) => e.steps.some((s) => s.type === 'order' && s.id === 'order_008')).map((e) => e.id)).toEqual(['event_097'])
    expect(content.orders.filter((o) => o.location === 'market' && o.eventOnly !== true).map((o) => o.id)).toEqual(['order_003'])
  })

  it('story_071・story_074 は先生とのビデオ通話（効果音 call）。物語は story_074 のナレーションで閉じる（event_099 の最後は chapterEnd）', () => {
    for (const id of ['story_071', 'story_074']) {
      expect(beats(id).some((b) => b.type === 'scene' && b.call === 'teacher'), id).toBe(true)
      expect(beats(id).some((b) => b.type === 'sfx' && b.id === 'call'), id).toBe(true)
    }
    expect(beats('story_074').at(-1)?.type).toBe('narration')
    const steps = event('event_099')?.steps ?? []
    expect(steps[0]).toEqual({ type: 'story', id: 'story_074' })
    expect(steps.at(-1)?.type).toBe('chapterEnd')
  })

  it('家具：桜色の手編みの敷物（furniture_054）は event_098 でもらう（ラグ）。桜の枝を挿した大きなつぼ（furniture_055）は event_099 のあと Lv.11・380コインで買える（床の右手前）。どちらも部屋の絵がある', () => {
    const find = (id: string) => content.furniture.find((f) => f.id === id)
    expect(find('furniture_054')).toMatchObject({ giftEvent: 'event_098', slot: 'rug', image: 'knit_rug', vocab: 'vocab_464', price: null, level: null })
    expect(find('furniture_055')).toMatchObject({ afterEvent: 'event_099', slot: 'floor_right', image: 'cherry_jar', vocab: 'vocab_189', price: 380, level: 11 })
    for (const key of ['knit_rug', 'cherry_jar']) {
      expect(assets.furniture[key], key).toBeDefined()
      expect(assets.roomFurniture[key], key).toBeDefined()
    }
  })

  it('読み物 reading_018 はハナからのメッセージ（受け取ったもの）・コラム column_020・リスニング listen_086〜089', () => {
    expect(content.readings.find((r) => r.id === 'reading_018')).toMatchObject({ chapter: 20, style: 'message' })
    expect(content.readings.find((r) => r.id === 'reading_018')?.sent).toBeUndefined()
    expect(content.columns.some((c) => c.id === 'column_020')).toBe(true)
    expect(content.listening.filter((l) => l.id >= 'listen_086' && l.id <= 'listen_089')).toHaveLength(4)
  })

  it('基本ドリル「〜とき」（drill_022。15問）と「第2部のまとめ」（drill_023。18問）。どちらも図はない', () => {
    const drill = (id: string) => content.drills.find((d) => d.id === id)
    expect(drill('drill_022')).toMatchObject({ titleJa: '「〜とき」' })
    expect(drill('drill_022')?.items).toHaveLength(15)
    expect(drill('drill_023')).toMatchObject({ titleJa: '第2部のまとめ' })
    expect(drill('drill_023')?.items).toHaveLength(18)
    for (const id of ['drill_022', 'drill_023']) expect(drill(id)?.figures, id).toBeUndefined()
  })

  it('文法カード grammar_040（〜(으)ㄹ 때）は吹き出しの形で、分かれ道の図と比べる図', () => {
    const g = content.grammar.find((x) => x.id === 'grammar_040')
    expect(g?.bubbles?.flatMap((b) => (b.figures ?? []).map((f) => f.type))).toEqual(['branch', 'compare'])
  })

  it('実績「第2部クリア」（achievement_026。第20章をクリアする・コイン100。一覧では「初級クリア」〔第26章〕の1つ前。区切り5 の Q3 の A）：第20章のイベントをすべて終えたら達成し、第19章までなら達成しない', () => {
    expect(content.achievements.at(-2)).toMatchObject({ id: 'achievement_026', titleJa: '第2部クリア', descriptionJa: '第20章をクリアする', condition: { type: 'chapterCleared', target: 20 }, coins: 100, reviewed: true })
    const ctx = { balance: content.balance, achievements: content.achievements, events: content.events, chapters: content.chapters }
    const base = createNewSave('2026-12-29T00:00:00.000Z')
    const upTo = (chapter: number) => ({ ...base, stats: { ...base.stats, levelShown: 1 }, progress: { ...base.progress, completedEvents: content.events.filter((e) => e.chapter <= chapter).map((e) => e.id) } })
    expect(settleGrowth(upTo(19), ctx).achievements).not.toContain('achievement_026')
    const done = settleGrowth(upTo(20), ctx)
    expect(done.achievements).toContain('achievement_026')
    expect(settleGrowth(done.save, ctx).achievements).toEqual([])
  })

  it('選択肢にしない組 pair_023（진짜／정말。どちらも「本当に」）', () => {
    const pair = content.confusables.find((p) => p.id === 'pair_023')
    expect([...(pair?.words ?? [])].sort()).toEqual(['vocab_243', 'vocab_478'])
  })
})

describe('第21章（Phase 10 区切り1）', () => {
  it('本文から探す問題（findIn: lines）の答えは、本文のどれかの文に、空白で区切った語が続いて並ぶ形である（2語以上は順に押して選ぶ。reading_019 の「산 후에」）', () => {
    const plain = (t: string) => normalizeAnswer(t)
    let checked = 0
    for (const r of content.readings) {
      for (const [i, q] of r.questions.entries()) {
        if (q.type !== 'find' || q.findIn !== 'lines') continue
        const want = textChunks(q.answer).map(plain)
        const found = r.lines.some((l) => {
          const words = textChunks(l.korean).map(plain)
          return words.some((_, s) => want.every((w, k) => words[s + k] === w))
        })
        expect(found, `${r.id} の ${i + 1}問目「${q.answer}」`).toBe(true)
        checked++
      }
    }
    expect(checked).toBeGreaterThan(5)
  })

  const event = (id: string) => content.events.find((e) => e.id === id)
  const beats = (id: string) => content.stories.find((st) => st.id === id)?.beats ?? []
  const find = (id: string) => content.furniture.find((f) => f.id === id)

  it('教材の章の番号は、どれも chapters.json にある章（区切り1 の Q1 の A：検証の章の上限を 26 に一度に上げたので、まだない章の番号の書きまちがいはここで捕まえる）', () => {
    const chapters = new Set(content.chapters.map((c) => c.chapter))
    let checked = 0
    for (const [name, list] of Object.entries(content)) {
      if (name === 'chapters' || !Array.isArray(list)) continue
      for (const item of list as unknown[]) {
        const chapter = (item as { chapter?: unknown }).chapter
        if (typeof chapter !== 'number') continue
        checked++
        expect(chapters.has(chapter), `${name} ${(item as { id?: string }).id ?? ''}：第${chapter}章`).toBe(true)
      }
    }
    expect(checked).toBeGreaterThan(300)
  })

  it('第21章は自宅と市場だけ（新しい施設はない）。第3部の始まり（event_100 は第20章の最後のイベントのあと）。章の言葉', () => {
    expect([...new Set(content.events.filter((e) => e.chapter === 21).map((e) => e.location))]).toEqual(['home', 'market'])
    expect(event('event_100')?.requires).toEqual(['event_099'])
    expect(content.chapters.find((c) => c.chapter === 21)).toMatchObject({
      titleJa: '部屋の模様替え',
      goalJa: '「〜する前に」「〜した後に」を使って、することの順番を話せる。',
      allDoneJa: '布団とカーテンを替えて、部屋が新しくなりました！続きの章は準備中です。好きな場所で遊び直せます',
    })
  })

  it('場面の背景 bedding_shop（市場の布団屋）は event_102 の中だけ（最初の段）。おはなし story_076 も bedding_shop。市場のふだんの背景は market のまま', () => {
    expect(content.events.filter((e) => e.steps.some((s) => s.type === 'background' && s.id === 'bedding_shop')).map((e) => e.id)).toEqual(['event_102'])
    expect(event('event_102')?.location).toBe('market')
    expect(event('event_102')?.steps[0]).toEqual({ type: 'background', id: 'bedding_shop' })
    expect(beats('story_076')[0]).toEqual({ type: 'scene', background: 'bedding_shop' })
    expect(assets.backgrounds['bedding_shop']).toBeDefined()
    expect(backgroundImage('market')).not.toBe(backgroundImage('bedding_shop'))
  })

  it('新しい人物は布団屋の店主（bedding_vendor。名札だけ）。会話は market_008（おかみ）・market_009（布団屋の店主。市場）・home_019（ハナ）・home_020（スジン）', () => {
    expect(findCharacter('bedding_vendor')).toMatchObject({ roleJa: '布団屋の店主' })
    expect(figureOf(findCharacter('bedding_vendor'))).toBe('silhouette')
    const talks = Object.fromEntries(['market_008', 'market_009', 'home_019', 'home_020'].map((id) => [id, [findConversation(id)?.location, findConversation(id)?.character]]))
    expect(talks).toEqual({
      market_008: ['market', 'market_vendor'],
      market_009: ['market', 'bedding_vendor'],
      home_019: ['home', 'friend'],
      home_020: ['home', 'neighbor'],
    })
  })

  it('布団・カーテン（furniture_056〜061）：キルトと水色のカーテンは event_103 でもらう。ほかの4つは event_105 のあとカタログで買う（値段と Lv. は区切り1 の Q4 の A で案のまま）。どれも重ね絵と小さな絵がある', () => {
    expect(find('furniture_056')).toMatchObject({ slot: 'bedding', giftEvent: 'event_103', image: 'bedding_quilt', vocab: 'vocab_432', price: null, level: null })
    expect(find('furniture_059')).toMatchObject({ slot: 'curtain', giftEvent: 'event_103', image: 'curtain_skyblue', vocab: 'vocab_492', price: null, level: null })
    expect(find('furniture_057')).toMatchObject({ slot: 'bedding', afterEvent: 'event_105', image: 'bedding_pink', price: 220, level: 11 })
    expect(find('furniture_058')).toMatchObject({ slot: 'bedding', afterEvent: 'event_105', image: 'bedding_stripe', price: 240, level: 12 })
    expect(find('furniture_060')).toMatchObject({ slot: 'curtain', afterEvent: 'event_105', image: 'curtain_green', price: 260, level: 12 })
    expect(find('furniture_061')).toMatchObject({ slot: 'curtain', afterEvent: 'event_105', image: 'curtain_navy', price: 200, level: 11 })
    for (const key of ['bedding_quilt', 'bedding_pink', 'bedding_stripe', 'curtain_skyblue', 'curtain_green', 'curtain_navy']) {
      expect(assets.furniture[key], key).toBeDefined()
      expect(assets.roomFurniture[key], key).toBeDefined()
    }
  })

  it('event_103（ハナと模様替え）を終えると、キルトと水色のカーテンをもらい、空いている布団・カーテンの場所に置かれる', () => {
    const ctx = { balance: content.balance, achievements: content.achievements, events: content.events, chapters: content.chapters, furniture: content.furniture }
    const base = createNewSave('2026-12-31T00:00:00.000Z')
    const upTo = (id: string) => {
      const ids = content.events.map((e) => e.id)
      return { ...base, stats: { ...base.stats, levelShown: 1 }, progress: { ...base.progress, completedEvents: ids.slice(0, ids.indexOf(id) + 1) } }
    }
    expect(settleGrowth(upTo('event_102'), ctx).save.home.placement).not.toHaveProperty('bedding')
    const after = settleGrowth(upTo('event_103'), ctx).save.home.placement
    expect(after['bedding']).toBe('furniture_056')
    expect(after['curtain']).toBe('furniture_059')
  })

  it('文法カード grammar_041（〜기 전에）は部品の図を2つ、grammar_042（〜(으)ㄴ 후에）は分かれ道の図と比べる図（どちらも吹き出しの形）', () => {
    const figs = (id: string) => content.grammar.find((x) => x.id === id)?.bubbles?.flatMap((b) => (b.figures ?? []).map((f) => f.type))
    expect(figs('grammar_041')).toEqual(['formation', 'formation'])
    expect(figs('grammar_042')).toEqual(['branch', 'compare'])
  })

  it('読み物 reading_019 はハナの返事（受け取ったメッセージ）。基本ドリル「前と後」（drill_024。15問・図なし。-(으)ㄴ 후에 の答えは -(으)ㄴ 다음에 も正解）。選択肢にしない組 pair_024（깨끗해요／예뻐요）', () => {
    expect(content.readings.find((r) => r.id === 'reading_019')).toMatchObject({ chapter: 21, style: 'message' })
    expect(content.readings.find((r) => r.id === 'reading_019')?.sent).toBeUndefined()
    const drill = content.drills.find((d) => d.id === 'drill_024')
    expect(drill).toMatchObject({ titleJa: '前と後' })
    expect(drill?.items).toHaveLength(15)
    expect(drill?.figures).toBeUndefined()
    expect(drill?.items.find((i) => i.korean === '먹은 후에')?.alternatives).toEqual(['먹은 다음에'])
    expect([...(content.confusables.find((p) => p.id === 'pair_024')?.words ?? [])].sort()).toEqual(['vocab_269', 'vocab_500'])
  })

  it('story_075・story_077 は先生とのビデオ通話（効果音 call）。story_076 は布団屋でハナが立つ', () => {
    for (const id of ['story_075', 'story_077']) {
      expect(beats(id).some((b) => b.type === 'scene' && b.call === 'teacher'), id).toBe(true)
      expect(beats(id).some((b) => b.type === 'sfx' && b.id === 'call'), id).toBe(true)
    }
    expect(beats('story_076').some((b) => b.type === 'scene' && b.character === 'friend')).toBe(true)
    expect(event('event_105')?.steps.at(-1)?.type).toBe('chapterEnd')
  })
})

describe('第22章（Phase 10 区切り2）', () => {
  const event = (id: string) => content.events.find((e) => e.id === id)
  const beats = (id: string) => content.stories.find((st) => st.id === id)?.beats ?? []
  const find = (id: string) => content.furniture.find((f) => f.id === id)

  it('第22章は自宅・駅・カフェだけ（新しい施設はない）。event_106 は第21章の最後のイベントのあと。章の言葉', () => {
    expect([...new Set(content.events.filter((e) => e.chapter === 22).map((e) => e.location))]).toEqual(['home', 'station', 'cafe'])
    expect(event('event_106')?.requires).toEqual(['event_105'])
    expect(content.chapters.find((c) => c.chapter === 22)).toMatchObject({
      titleJa: 'TOPIK の試験',
      goalJa: '「〜しません」の長い言い方と、改まった「〜します」・相手の様子を思う「〜でしょうね」を使える。',
      allDoneJa: '初めての TOPIK を受けました！続きの章は準備中です。好きな場所で遊び直せます',
    })
    expect(event('event_110')?.steps.at(-1)?.type).toBe('chapterEnd')
  })

  it('場面の背景 exam_room（試験会場の教室）は event_108 の中だけ（地下鉄 subway のあと）。おはなし story_079 も exam_room。駅のふだんの背景は station のまま', () => {
    expect(content.events.filter((e) => e.steps.some((s) => s.type === 'background' && s.id === 'exam_room')).map((e) => e.id)).toEqual(['event_108'])
    const bg = (event('event_108')?.steps ?? []).flatMap((s) => (s.type === 'background' ? [s.id] : []))
    expect(bg).toEqual(['subway', 'exam_room'])
    expect(event('event_108')?.location).toBe('station')
    expect(beats('story_079')[0]).toEqual({ type: 'scene', background: 'exam_room' })
    expect(assets.backgrounds['exam_room']).toBeDefined()
    expect(backgroundImage('station')).not.toBe(backgroundImage('exam_room'))
  })

  it('新しい人物は試験の係の人（exam_staff。名札だけ）。会話は home_021（ハナ）・station_007（係の人。駅）・cafe_023（ジフン）。story_079 では係の人と放送が話す', () => {
    expect(findCharacter('exam_staff')).toMatchObject({ roleJa: '試験の係の人' })
    expect(figureOf(findCharacter('exam_staff'))).toBe('silhouette')
    const talks = Object.fromEntries(['home_021', 'station_007', 'cafe_023'].map((id) => [id, [findConversation(id)?.location, findConversation(id)?.character]]))
    expect(talks).toEqual({ home_021: ['home', 'friend'], station_007: ['station', 'exam_staff'], cafe_023: ['cafe', 'cafe_staff'] })
    const speakers = new Set(beats('story_079').flatMap((b) => ('speaker' in b ? [b.speaker] : [])))
    expect(speakers.has('exam_staff')).toBe(true)
    expect(speakers.has('announcement')).toBe(true)
  })

  it('家具：ヨッの缶（furniture_062）は event_107 でもらう・問題集の山（furniture_063）は event_110 のあとカタログで 320・Lv.12（区切り2 の Q4 の A）。どちらも窓のそば（開発者の指定）。絵がある', () => {
    expect(find('furniture_062')).toMatchObject({ slot: 'window', giftEvent: 'event_107', image: 'yeot_can', vocab: 'vocab_512', price: null, level: null, milestone: null })
    expect(find('furniture_063')).toMatchObject({ slot: 'window', afterEvent: 'event_110', image: 'topik_books', vocab: 'vocab_503', price: 320, level: 12, milestone: null })
    for (const key of ['yeot_can', 'topik_books']) {
      expect(assets.furniture[key], key).toBeDefined()
      expect(assets.roomFurniture[key], key).toBeDefined()
    }
  })

  it('文法カード grammar_043（〜지 않아요）は部品の図2つと比べる図、grammar_044（〜겠-）は kind のない分かれ道の図（意味で分ける。どちらも吹き出しの形）', () => {
    const figs = (id: string) => content.grammar.find((x) => x.id === id)?.bubbles?.flatMap((b) => b.figures ?? [])
    expect(figs('grammar_043')?.map((f) => f.type)).toEqual(['formation', 'formation', 'compare'])
    const branch = figs('grammar_044')
    expect(branch?.map((f) => f.type)).toEqual(['branch'])
    expect(branch?.[0]).not.toHaveProperty('kind')
  })

  it('読み物 reading_020 は試験の案内（notice）。2語の答え「꺼 주세요」を本文から探す。基本ドリル「長い否定」（drill_025。15問・図なし・안 の形は正解にしない）。選択肢にしない組 pair_025・pair_026', () => {
    const reading = content.readings.find((r) => r.id === 'reading_020')
    expect(reading).toMatchObject({ chapter: 22, style: 'notice' })
    expect(reading?.questions.some((q) => q.type === 'find' && q.answer === '꺼 주세요')).toBe(true)
    const drill = content.drills.find((d) => d.id === 'drill_025')
    expect(drill).toMatchObject({ titleJa: '長い否定' })
    expect(drill?.items).toHaveLength(15)
    expect(drill?.figures).toBeUndefined()
    expect(drill?.items.every((i) => i.alternatives === undefined)).toBe(true)
    expect([...(content.confusables.find((p) => p.id === 'pair_025')?.words ?? [])].sort()).toEqual(['vocab_462', 'vocab_513'])
    expect([...(content.confusables.find((p) => p.id === 'pair_026')?.words ?? [])].sort()).toEqual(['vocab_470', 'vocab_501'])
  })

  it('story_078・story_080 は先生とのビデオ通話（効果音 call）', () => {
    for (const id of ['story_078', 'story_080']) {
      expect(beats(id).some((b) => b.type === 'scene' && b.call === 'teacher'), id).toBe(true)
      expect(beats(id).some((b) => b.type === 'sfx' && b.id === 'call'), id).toBe(true)
    }
  })
})

describe('第23章（Phase 10 区切り3）', () => {
  const event = (id: string) => content.events.find((e) => e.id === id)
  const beats = (id: string) => content.stories.find((st) => st.id === id)?.beats ?? []
  const find = (id: string) => content.furniture.find((f) => f.id === id)
  const bgSteps = (id: string) => (event(id)?.steps ?? []).flatMap((s) => (s.type === 'background' ? [s.id] : []))

  it('第23章は自宅・駅・コンビニ・カフェだけ（新しい施設はない）。event_111 は第22章の最後のイベントのあと。章の言葉', () => {
    expect([...new Set(content.events.filter((e) => e.chapter === 23).map((e) => e.location))]).toEqual(['home', 'station', 'convenience_store', 'cafe'])
    expect(event('event_111')?.requires).toEqual(['event_110'])
    expect(content.chapters.find((c) => c.chapter === 23)).toMatchObject({
      titleJa: '梅雨と合格発表',
      goalJa: '「〜ので」と「〜したり」の言い方を使って、理由や、することを話せる。',
      allDoneJa: 'TOPIK 2級に合格しました！続きの章は準備中です。好きな場所で遊び直せます',
    })
    expect(event('event_116')?.steps.at(-1)?.type).toBe('chapterEnd')
  })

  it('場面の背景 downtown_rain（にわか雨の繁華街）は event_112 の中だけ（地下鉄 → 雨の繁華街 → 地下鉄）。おはなし story_082 も downtown_rain。駅のふだんの背景は station のまま', () => {
    expect(content.events.filter((e) => e.steps.some((s) => s.type === 'background' && s.id === 'downtown_rain')).map((e) => e.id)).toEqual(['event_112'])
    expect(bgSteps('event_112')).toEqual(['subway', 'downtown_rain', 'subway'])
    expect(event('event_112')?.location).toBe('station')
    expect(beats('story_082')[0]).toEqual({ type: 'scene', background: 'downtown_rain' })
    expect(assets.backgrounds['downtown_rain']).toBeDefined()
    expect(backgroundImage('station')).not.toBe(backgroundImage('downtown_rain'))
    expect(backgroundImage('downtown')).not.toBe(backgroundImage('downtown_rain'))
  })

  it('event_114 は玄関でハナと話して（home_022）、部屋に戻ってから一緒に番組を見る（story_083）', () => {
    const order = (event('event_114')?.steps ?? []).flatMap((s) => (s.type === 'background' ? [`bg:${s.id}`] : s.type === 'conversation' ? [`conv:${s.id}`] : s.type === 'story' ? [`story:${s.id}`] : []))
    expect(order).toEqual(['bg:entrance', 'conv:home_022', 'bg:home', 'story:story_083'])
  })

  it('新しい人物は練習生のハンビョル（trainee。立ち絵あり。テーマ色 #C2185B）。会話は convenience_store_007（ソヨン）・home_022（ハナ）・cafe_024（ジフン）', () => {
    const trainee = findCharacter('trainee')
    expect(trainee).toMatchObject({ roleJa: '練習生', name: { korean: '한별', pronunciation: 'ハンビョル' }, themeColor: '#C2185B' })
    expect(figureOf(trainee)).toBe('portrait')
    expect(contrastRatio('#FFFFFF', '#C2185B')).toBeGreaterThanOrEqual(4.5)
    for (const e of ['normal', 'smile', 'troubled'] as const) expect(assets.characters['trainee']?.[e], e).toBeDefined()
    const talks = Object.fromEntries(['convenience_store_007', 'home_022', 'cafe_024'].map((id) => [id, [findConversation(id)?.location, findConversation(id)?.character]]))
    expect(talks).toEqual({ convenience_store_007: ['convenience_store', 'store_clerk'], home_022: ['home', 'friend'], cafe_024: ['cafe', 'cafe_staff'] })
  })

  it('第23章の練習生は story_083 のテレビの画面の中だけ（call: trainee・screen: tv → call: null。第24章では本人として story_089 に出る。第25章の story_094・第26章の story_098 でもテレビの画面に出る）。司会の声は放送（announcement）。先生の通話（story_081・085）は screen を書かない', () => {
    const b = beats('story_083')
    const open = b.findIndex((x) => x.type === 'scene' && x.call === 'trainee')
    const close = b.findIndex((x) => x.type === 'scene' && x.call === null)
    expect(b[open]).toEqual({ type: 'scene', call: 'trainee', screen: 'tv' })
    expect(open).toBeLessThan(close)
    const traineeLines = b.flatMap((x, i) => (x.type === 'line' && x.speaker === 'trainee' ? [i] : []))
    expect(traineeLines.length).toBeGreaterThan(0)
    expect(traineeLines.every((i) => i > open && i < close)).toBe(true)
    expect(b.some((x) => x.type === 'line' && x.speaker === 'announcement')).toBe(true)
    const tvScenes = content.stories.flatMap((st) => st.beats.filter((x) => x.type === 'scene' && x.screen !== undefined).map(() => st.id))
    expect(tvScenes).toEqual(['story_083', 'story_094', 'story_098'])
    const speakersElsewhere = content.stories.filter((st) => st.chapter === 23 && st.id !== 'story_083').some((st) => st.beats.some((x) => (x.type === 'line' && x.speaker === 'trainee') || (x.type === 'scene' && (x.character === 'trainee' || x.call === 'trainee'))))
    expect(speakersElsewhere).toBe(false)
    for (const id of ['story_081', 'story_085']) {
      expect(beats(id).some((x) => x.type === 'scene' && x.call === 'teacher' && x.screen === undefined), id).toBe(true)
      expect(beats(id).some((x) => x.type === 'sfx' && x.id === 'call'), id).toBe(true)
    }
  })

  it('一枚絵 pass_toast は story_084（カフェ）で出して、消す。効果音 door_bell・toast', () => {
    const b = beats('story_084')
    expect(b.findIndex((x) => x.type === 'scene' && x.image === 'pass_toast')).toBeLessThan(b.findIndex((x) => x.type === 'scene' && x.image === null))
    expect(b.filter((x) => x.type === 'sfx').map((x) => (x.type === 'sfx' ? x.id : ''))).toEqual(['door_bell', 'toast'])
    expect(assets.cg['pass_toast']).toBeDefined()
  })

  it('家具：除湿機（furniture_064）は event_116 のあとカタログで 360・Lv.13（区切り3 の Q3 の A。加湿器と同じ床の右手前）・額に入れた成績表（furniture_065）は event_116 でもらう（壁の右。開発者の指定）。絵がある', () => {
    expect(find('furniture_064')).toMatchObject({ slot: 'floor_right', afterEvent: 'event_116', image: 'dehumidifier', vocab: 'vocab_529', price: 360, level: 13, milestone: null })
    expect(find('furniture_015')?.slot).toBe('floor_right')
    expect(find('furniture_065')).toMatchObject({ slot: 'wall_right', giftEvent: 'event_116', image: 'score_frame', vocab: 'vocab_542', price: null, level: null, milestone: null })
    for (const key of ['dehumidifier', 'score_frame']) {
      expect(assets.furniture[key], key).toBeDefined()
      expect(assets.roomFurniture[key], key).toBeDefined()
    }
  })

  it('文法カード grammar_045（〜기 때문에）・grammar_046（〜거나）は、どちらも部品の図2つと比べる図（吹き出しの形）', () => {
    const figs = (id: string) => content.grammar.find((x) => x.id === id)?.bubbles?.flatMap((b) => b.figures ?? [])
    expect(figs('grammar_045')?.map((f) => f.type)).toEqual(['formation', 'formation', 'compare'])
    expect(figs('grammar_046')?.map((f) => f.type)).toEqual(['formation', 'formation', 'compare'])
  })

  it('読み物 reading_021 は梅雨のお知らせ（notice）。「쓰거나」を本文から探す。基本ドリル「天気と季節」（drill_026。15問・図なし）。選択肢にしない組 pair_027〜029', () => {
    const reading = content.readings.find((r) => r.id === 'reading_021')
    expect(reading).toMatchObject({ chapter: 23, style: 'notice' })
    expect(reading?.questions.some((q) => q.type === 'find' && q.answer === '쓰거나')).toBe(true)
    const drill = content.drills.find((d) => d.id === 'drill_026')
    expect(drill).toMatchObject({ titleJa: '天気と季節' })
    expect(drill?.items).toHaveLength(15)
    expect(drill?.figures).toBeUndefined()
    const pair = (id: string) => [...(content.confusables.find((p) => p.id === id)?.words ?? [])].sort()
    expect(pair('pair_027')).toEqual(['vocab_542', 'vocab_543'])
    expect(pair('pair_028')).toEqual(['vocab_339', 'vocab_532'])
    expect(pair('pair_029')).toEqual(['vocab_113', 'vocab_545'])
  })
})

describe('第24章（Phase 10 区切り4）', () => {
  const event = (id: string) => content.events.find((e) => e.id === id)
  const story = (id: string) => content.stories.find((st) => st.id === id)
  const beats = (id: string) => story(id)?.beats ?? []
  const find = (id: string) => content.furniture.find((f) => f.id === id)
  const bgSteps = (id: string) => (event(id)?.steps ?? []).flatMap((s) => (s.type === 'background' ? [s.id] : []))
  const order = (id: string) => (event(id)?.steps ?? []).flatMap((s) => (s.type === 'background' ? [`bg:${s.id}`] : s.type === 'conversation' ? [`conv:${s.id}`] : s.type === 'story' ? [`story:${s.id}`] : []))

  it('第24章は自宅・カフェ・市場・公園だけ（新しい施設はない）。event_117 は第23章の最後のイベントのあと。章の言葉', () => {
    expect([...new Set(content.events.filter((e) => e.chapter === 24).map((e) => e.location))]).toEqual(['home', 'cafe', 'market', 'park'])
    expect(event('event_117')?.requires).toEqual(['event_116'])
    expect(content.chapters.find((c) => c.chapter === 24)).toMatchObject({
      titleJa: '夏の暑さと参鶏湯',
      goalJa: '「〜する？」と「〜けど・〜ので」の言い方を使って、誘ったり、理由を先に言ったりできる。',
      allDoneJa: 'ハンビョルのライブを見に行きました！続きの章は準備中です。好きな場所で遊び直せます',
    })
    const end = event('event_121')?.steps.at(-1)
    expect(end?.type).toBe('chapterEnd')
    expect(end?.type === 'chapterEnd' ? end.textJa : '').toContain('カタログに、扇風機と竹夫人が並びました。')
  })

  it('場面の背景 samgyetang_shop（参鶏湯の店）は event_119 の中だけ（店 → 市場に戻す）。おはなし story_087 も samgyetang_shop。市場のふだんの背景は market のまま', () => {
    expect(content.events.filter((e) => e.steps.some((s) => s.type === 'background' && s.id === 'samgyetang_shop')).map((e) => e.id)).toEqual(['event_119'])
    expect(order('event_119')).toEqual(['bg:samgyetang_shop', 'story:story_087', 'conv:market_010', 'story:story_088', 'bg:market'])
    expect(event('event_119')?.location).toBe('market')
    expect(beats('story_087')[0]).toEqual({ type: 'scene', background: 'samgyetang_shop' })
    expect(assets.backgrounds['samgyetang_shop']).toBeDefined()
    expect(backgroundImage('market')).not.toBe(backgroundImage('samgyetang_shop'))
  })

  it('場面の背景 hangang_night（夜の漢江）は event_120 の中だけ（漢江 → 公園に戻す。第20章の cherry_park と同じ形）。おはなし story_089 も hangang_night', () => {
    expect(content.events.filter((e) => e.steps.some((s) => s.type === 'background' && s.id === 'hangang_night')).map((e) => e.id)).toEqual(['event_120'])
    expect(order('event_120')).toEqual(['bg:hangang_night', 'story:story_089', 'conv:park_007', 'bg:park'])
    expect(bgSteps('event_120').at(-1)).toBe('park')
    expect(event('event_120')?.location).toBe('park')
    expect(beats('story_089')[0]).toEqual({ type: 'scene', background: 'hangang_night' })
    expect(assets.backgrounds['hangang_night']).toBeDefined()
    expect(backgroundImage('park')).not.toBe(backgroundImage('hangang_night'))
  })

  it('新しい人物は参鶏湯の店の人（restaurant_staff。名札だけ）。会話は cafe_025（ジフン）・market_010（店の人）・park_007（ハンビョル）', () => {
    const staff = findCharacter('restaurant_staff')
    expect(staff?.roleJa).toBe('参鶏湯の店の人')
    expect(figureOf(staff)).toBe('silhouette')
    const talks = Object.fromEntries(['cafe_025', 'market_010', 'park_007'].map((id) => [id, [findConversation(id)?.location, findConversation(id)?.character]]))
    expect(talks).toEqual({ cafe_025: ['cafe', 'cafe_staff'], market_010: ['market', 'restaurant_staff'], park_007: ['park', 'trainee'] })
  })

  it('ハンビョルは story_089 で本人として出る（テレビの枠なし・立ち絵あり。第23章のテレビの間だけ立ち絵を隠す動きは出ない）', () => {
    const st = story('story_089')
    if (st === undefined) throw new Error('story_089 がない')
    expect(st.beats.some((x) => x.type === 'scene' && x.character === 'trainee')).toBe(true)
    expect(st.beats.some((x) => x.type === 'scene' && (x.call !== undefined || x.screen !== undefined))).toBe(false)
    let s = startStory(st, 'park')
    let traineeLines = 0
    for (let i = 0; i < 100 && !s.done; i++) {
      const shown = currentShown(st, s)
      if (shown?.kind === 'line' && shown.line.speaker === 'trainee') {
        traineeLines++
        // 立ち絵が出る条件（StoryStep）：場面の人物に立ち絵があり、テレビの枠を出していない
        expect(s.stage).toMatchObject({ background: 'hangang_night', character: 'trainee', call: null, callScreen: null, image: null })
        expect(assets.characters[s.stage.character ?? '']).toBeDefined()
      }
      s = shown?.kind === 'choice' ? chooseInStory(st, s, 0) : advanceStory(st, s)
    }
    expect(s.done).toBe(true)
    expect(traineeLines).toBe(2)
    // テレビの枠は、第23章の story_083・第25章の story_094・第26章の story_098 だけ（第24章にはない）
    expect(content.stories.flatMap((x) => x.beats.filter((b) => b.type === 'scene' && b.screen !== undefined).map(() => x.id))).toEqual(['story_083', 'story_094', 'story_098'])
    const talk = findConversation('park_007')
    const exprs = new Set(talk?.turns.flatMap((t) => t.lines.filter((l) => l.speaker === 'trainee').map((l) => l.expression)))
    for (const e of ['normal', 'smile', 'troubled'] as const) {
      expect(exprs.has(e), e).toBe(true)
      expect(assets.characters['trainee']?.[e], e).toBeDefined()
    }
  })

  it('一枚絵 samgyetang_table は story_088（参鶏湯の店）で出して、消す。効果音は call（story_086・090）・phone_message（story_088・090）', () => {
    const b = beats('story_088')
    const shown = b.findIndex((x) => x.type === 'scene' && x.image === 'samgyetang_table')
    expect(shown).toBeGreaterThanOrEqual(0)
    expect(shown).toBeLessThan(b.findIndex((x) => x.type === 'scene' && x.image === null))
    expect(assets.cg['samgyetang_table']).toBeDefined()
    const sfx = (id: string) => beats(id).flatMap((x) => (x.type === 'sfx' ? [x.id] : []))
    expect({ s086: sfx('story_086'), s087: sfx('story_087'), s088: sfx('story_088'), s089: sfx('story_089'), s090: sfx('story_090') }).toEqual({ s086: ['call'], s087: [], s088: ['phone_message'], s089: [], s090: ['call', 'phone_message'] })
    for (const id of ['story_086', 'story_090']) expect(beats(id).some((x) => x.type === 'scene' && x.call === 'teacher' && x.screen === undefined), id).toBe(true)
  })

  it('家具：扇風機（furniture_066）は窓のそば・竹夫人（furniture_067）は床の左手前。どちらも event_121 のあとカタログで買える（扇風機 380・竹夫人 300・Lv.14。区切り4 の Q1 の A）。絵がある', () => {
    expect(find('furniture_066')).toMatchObject({ slot: 'window', afterEvent: 'event_121', image: 'fan', vocab: 'vocab_569', price: 380, level: 14, milestone: null })
    expect(find('furniture_067')).toMatchObject({ slot: 'floor_left', afterEvent: 'event_121', image: 'jukbuin', vocab: 'vocab_570', price: 300, level: 14, milestone: null })
    for (const key of ['fan', 'jukbuin']) {
      expect(assets.furniture[key], key).toBeDefined()
      expect(assets.roomFurniture[key], key).toBeDefined()
    }
  })

  it('文法カード grammar_047（〜(으)ㄹ래요）はパッチムの分かれ道と比べる図、grammar_048（〜는데）は言葉の種類の分かれ道（どちらも吹き出しの形）', () => {
    const figs = (id: string) => content.grammar.find((x) => x.id === id)?.bubbles?.flatMap((b) => b.figures ?? [])
    expect(figs('grammar_047')?.map((f) => f.type)).toEqual(['branch', 'compare'])
    expect(figs('grammar_048')?.map((f) => f.type)).toEqual(['branch'])
    const branch47 = figs('grammar_047')?.[0]
    const branch48 = figs('grammar_048')?.[0]
    expect(branch47?.type === 'branch' ? [branch47.kind, branch47.routes.length] : null).toEqual(['batchim', 3])
    expect(branch48?.type === 'branch' ? [branch48.kind, branch48.routes.length] : null).toEqual([undefined, 3])
  })

  it('読み物 reading_022 はハナからのメッセージ（受け取ったもの）。「먹을래」を本文から探す。基本ドリル「誘う言い方」（drill_027。15問・図なし）。選択肢にしない組 pair_030〜033', () => {
    const reading = content.readings.find((r) => r.id === 'reading_022')
    expect(reading).toMatchObject({ chapter: 24, style: 'message' })
    expect(reading?.sent).toBeUndefined()
    expect(reading?.questions.some((q) => q.type === 'find' && q.answer === '먹을래')).toBe(true)
    const drill = content.drills.find((d) => d.id === 'drill_027')
    expect(drill).toMatchObject({ titleJa: '誘う言い方' })
    expect(drill?.items).toHaveLength(15)
    expect(drill?.figures).toBeUndefined()
    const pair = (id: string) => [...(content.confusables.find((p) => p.id === id)?.words ?? [])].sort()
    expect(pair('pair_030')).toEqual(['vocab_538', 'vocab_564'])
    expect(pair('pair_031')).toEqual(['vocab_332', 'vocab_551'])
    expect(pair('pair_032')).toEqual(['vocab_267', 'vocab_556'])
    expect(pair('pair_033')).toEqual(['vocab_287', 'vocab_496'])
  })
})

describe('第25章（Phase 10 区切り5）', () => {
  const event = (id: string) => content.events.find((e) => e.id === id)
  const story = (id: string) => content.stories.find((st) => st.id === id)
  const beats = (id: string) => story(id)?.beats ?? []
  const find = (id: string) => content.furniture.find((f) => f.id === id)
  const sceneBgs = (id: string) => beats(id).flatMap((x) => (x.type === 'scene' && x.background !== undefined ? [x.background] : []))
  const order = (id: string) => (event(id)?.steps ?? []).flatMap((s) => (s.type === 'background' ? [`bg:${s.id}`] : s.type === 'conversation' ? [`conv:${s.id}`] : s.type === 'story' ? [`story:${s.id}`] : s.type === 'column' ? [`column:${s.id}`] : []))

  it('第25章は自宅・カフェ・ソウル駅・おばあさんの家・釜山の海辺（新しい施設はない）。event_122 は第24章の最後のイベントのあと。章の言葉（第3部の最後の章ではない。区切り5 の Q1 の A）', () => {
    expect([...new Set(content.events.filter((e) => e.chapter === 25).map((e) => e.location))]).toEqual(['home', 'cafe', 'station', 'grandma_house', 'busan_beach'])
    expect(event('event_122')?.requires).toEqual(['event_121'])
    expect(content.chapters.find((c) => c.chapter === 25)).toMatchObject({
      titleJa: '釜山で秋夕',
      goalJa: '「〜することになる」と「〜でしょう・〜ですよね」の言い方を使って、決まったことを伝えたり、相手に確かめたりできる。',
      allDoneJa: 'ハンビョルのデビューが決まりました！続きの章は準備中です。好きな場所で遊び直せます',
    })
    const end = event('event_127')?.steps.at(-1)
    expect(end?.type).toBe('chapterEnd')
    expect(end?.type === 'chapterEnd' ? end.textJa : '').toContain('おばあさんからトクサルをもらいました。ハンビョルの応援うちわが、カタログに並びました。')
  })

  it('ソウルから釜山へ（第15〜16章と同じ形。区切り5 の Q4 の A）：event_124 はソウル駅で、story_092 の中で seoul_station → ktx。次の event_125〜127 は釜山の地区。帰りは story_095 の中で grandma_house → ktx → home', () => {
    expect(event('event_124')?.location).toBe('station')
    expect(order('event_124')).toEqual(['story:story_092'])
    expect(sceneBgs('story_092')).toEqual(['seoul_station', 'ktx'])
    expect(['event_125', 'event_126', 'event_127'].map((id) => [id, findLocation(event(id)?.location ?? '')?.district, event(id)?.requires])).toEqual([
      ['event_125', 'busan', ['event_124']],
      ['event_126', 'busan', ['event_125']],
      ['event_127', 'busan', ['event_126']],
    ])
    expect(sceneBgs('story_095')).toEqual(['grandma_house', 'ktx', 'home'])
    expect(sceneBgs('story_091')).toEqual(['home'])
    expect(sceneBgs('story_093')).toEqual(['grandma_house'])
  })

  it('event_126 は海辺で会話のあと、背景をおばあさんの家に切り替えて story_094（決勝の夜）、海辺に戻してからコラム。海辺のふだんの背景は busan_beach のまま', () => {
    expect(order('event_126')).toEqual(['conv:busan_beach_002', 'bg:grandma_house', 'story:story_094', 'bg:busan_beach', 'column:column_025'])
    expect(event('event_126')?.location).toBe('busan_beach')
    expect(beats('story_094')[0]).toEqual({ type: 'scene', background: 'grandma_house' })
    expect(backgroundImage('busan_beach')).not.toBe(backgroundImage('grandma_house'))
  })

  it('story_094：テレビの画面（call: trainee・screen: tv）の間は、アナウンスとハンビョルの台詞で、立ち絵を出さない。閉じたあと、おばあさん・ハナの立ち絵が戻る（最後のハナは選択肢への返事。第23章の動きが、おばあさんでもそのまま働く）', () => {
    const st = story('story_094')
    if (st === undefined) throw new Error('story_094 がない')
    let s = startStory(st, 'grandma_house')
    const seen: string[] = []
    for (let i = 0; i < 100 && !s.done; i++) {
      const shown = currentShown(st, s)
      if (shown?.kind === 'line') {
        const who = shown.line.speaker
        if (who === 'trainee' || who === 'announcement') {
          // StoryStep は callScreen が tv の間、立ち絵を出さない
          expect(s.stage, `${i} ${who}`).toMatchObject({ background: 'grandma_house', call: 'trainee', callScreen: 'tv', image: null })
        } else {
          expect(s.stage, `${i} ${who}`).toMatchObject({ background: 'grandma_house', character: who, call: null, callScreen: null, image: null })
          expect(assets.characters[who], who).toBeDefined()
        }
        seen.push(`${who}${s.stage.callScreen === 'tv' ? '(tv)' : ''}`)
      }
      s = shown?.kind === 'choice' ? chooseInStory(st, s, 0) : advanceStory(st, s)
    }
    expect(s.done).toBe(true)
    expect(seen).toEqual(['friend', 'grandmother', 'announcement(tv)', 'trainee(tv)', 'announcement(tv)', 'trainee(tv)', 'grandmother', 'friend', 'friend'])
  })

  it('story_095：おばあさんは釜山に残るので、背景を KTX にする前に立ち絵を消す（character: null。区切り5 の報告のあとの教材の直し）。KTX とソウルの家では、おばあさんの立ち絵を出さない', () => {
    const st = story('story_095')
    if (st === undefined) throw new Error('story_095 がない')
    const ktx = st.beats.findIndex((x) => x.type === 'scene' && x.background === 'ktx')
    expect(st.beats[ktx - 1]).toEqual({ type: 'scene', character: null })
    let s = startStory(st, 'grandma_house')
    const seen = new Map<string, Set<string | null>>()
    for (let i = 0; i < 100 && !s.done; i++) {
      const shown = currentShown(st, s)
      seen.set(s.stage.background, (seen.get(s.stage.background) ?? new Set()).add(s.stage.character))
      s = shown?.kind === 'choice' ? chooseInStory(st, s, 0) : advanceStory(st, s)
    }
    expect(s.done).toBe(true)
    expect(seen.get('grandma_house')?.has('grandmother')).toBe(true)
    expect([...(seen.get('ktx') ?? [])]).toEqual([null])
    expect(seen.get('home')?.has('grandmother')).toBe(false)
  })

  it('会話は cafe_026（ジフン）・grandma_house_004（おばあさん）・busan_beach_002（ハナ）。新しい人物はいない', () => {
    const talks = Object.fromEntries(['cafe_026', 'grandma_house_004', 'busan_beach_002'].map((id) => [id, [findConversation(id)?.location, findConversation(id)?.character]]))
    expect(talks).toEqual({ cafe_026: ['cafe', 'cafe_staff'], grandma_house_004: ['grandma_house', 'grandmother'], busan_beach_002: ['busan_beach', 'friend'] })
  })

  it('一枚絵 songpyeon_table は story_093（おばあさんの家）で出して、消す。効果音は call（story_091・095）だけ', () => {
    const b = beats('story_093')
    const shown = b.findIndex((x) => x.type === 'scene' && x.image === 'songpyeon_table')
    expect(shown).toBeGreaterThanOrEqual(0)
    expect(shown).toBeLessThan(b.findIndex((x) => x.type === 'scene' && x.image === null))
    expect(assets.cg['songpyeon_table']).toBeDefined()
    const sfx = (id: string) => beats(id).flatMap((x) => (x.type === 'sfx' ? [x.id] : []))
    expect(Object.fromEntries(['story_091', 'story_092', 'story_093', 'story_094', 'story_095'].map((id) => [id, sfx(id)]))).toEqual({ story_091: ['call'], story_092: [], story_093: [], story_094: [], story_095: ['call'] })
    for (const id of ['story_091', 'story_095']) expect(beats(id).some((x) => x.type === 'scene' && x.call === 'teacher' && x.screen === undefined), id).toBe(true)
  })

  it('家具：떡살（furniture_068）は event_127 でもらい、壁の左（開発者の指定。区切り5 の Q2 の A）。応援うちわ（furniture_069）は壁の右で、event_127 のあとカタログで買える（260・Lv.15。Q3 の A）。絵がある', () => {
    expect(find('furniture_068')).toMatchObject({ slot: 'wall_left', giftEvent: 'event_127', image: 'tteoksal', vocab: 'vocab_595', price: null, level: null, milestone: null })
    expect(find('furniture_069')).toMatchObject({ slot: 'wall_right', afterEvent: 'event_127', image: 'cheer_fan', vocab: 'vocab_581', price: 260, level: 15, milestone: null })
    for (const key of ['tteoksal', 'cheer_fan']) {
      expect(assets.furniture[key], key).toBeDefined()
      expect(assets.roomFurniture[key], key).toBeDefined()
    }
  })

  it('文法カード grammar_049（〜게 되다）は比べる図と変化の段階の図、grammar_050（〜죠）は比べる図と表の図（どちらも吹き出しの形）', () => {
    const figs = (id: string) => content.grammar.find((x) => x.id === id)?.bubbles?.flatMap((b) => b.figures ?? [])
    expect(figs('grammar_049')?.map((f) => f.type)).toEqual(['compare', 'change'])
    expect(figs('grammar_050')?.map((f) => f.type)).toEqual(['compare', 'table'])
    const table = figs('grammar_050')?.[1]
    expect(table?.type === 'table' ? [table.columns, table.rows.map((r) => r.map((c) => ('korean' in c ? c.korean : c.textJa)))] : null).toEqual([
      ['ていねい', 'タメ口', '釜山の言葉'],
      [['덥죠?', '덥지?', '덥제?'], ['맛있죠?', '맛있지?', '맛있제?']],
    ])
  })

  it('読み物 reading_023 はハナのメモ（style: memo）。「빚어요」を本文から探す。基本ドリル「秋夕の言葉」（drill_028。15問・図なし）。選択肢にしない組 pair_034〜037', () => {
    const reading = content.readings.find((r) => r.id === 'reading_023')
    expect(reading).toMatchObject({ chapter: 25, style: 'memo' })
    expect(reading?.questions.some((q) => q.type === 'find' && q.answer === '빚어요')).toBe(true)
    const drill = content.drills.find((d) => d.id === 'drill_028')
    expect(drill).toMatchObject({ titleJa: '秋夕の言葉' })
    expect(drill?.items).toHaveLength(15)
    expect(drill?.figures).toBeUndefined()
    const pair = (id: string) => [...(content.confusables.find((p) => p.id === id)?.words ?? [])].sort()
    expect(pair('pair_034')).toEqual(['vocab_574', 'vocab_591'])
    expect(pair('pair_035')).toEqual(['vocab_571', 'vocab_572'])
    expect(pair('pair_036')).toEqual(['vocab_350', 'vocab_587'])
    expect(pair('pair_037')).toEqual(['vocab_024', 'vocab_573'])
  })
})

describe('第26章（Phase 10 区切り6）', () => {
  const event = (id: string) => content.events.find((e) => e.id === id)
  const story = (id: string) => content.stories.find((st) => st.id === id)
  const beats = (id: string) => story(id)?.beats ?? []
  const find = (id: string) => content.furniture.find((f) => f.id === id)
  const sfx = (id: string) => beats(id).flatMap((x) => (x.type === 'sfx' ? [x.id] : []))
  const order = (id: string) =>
    (event(id)?.steps ?? []).flatMap((s) =>
      s.type === 'conversation' ? [`conv:${s.id}`] : s.type === 'story' ? [`story:${s.id}`] : s.type === 'reading' ? [`reading:${s.id}`] : s.type === 'column' ? [`column:${s.id}`] : s.type === 'chapterEnd' ? ['chapterEnd'] : [],
    )

  it('第26章は自宅・カフェ・市場（新しい施設・場面の背景はない。GAME_SPEC 5章の書き方は教材に合わせた。区切り6 の Q3 の A）。event_128 は第25章の最後のイベントのあと。第26章がいちばん後ろの章', () => {
    expect([...new Set(content.events.filter((e) => e.chapter === 26).map((e) => e.location))]).toEqual(['home', 'cafe', 'market'])
    expect(content.events.filter((e) => e.chapter === 26).map((e) => e.id)).toEqual(['event_128', 'event_129', 'event_130', 'event_131', 'event_132', 'event_133'])
    expect(event('event_128')?.requires).toEqual(['event_127'])
    expect(Math.max(...content.events.map((e) => e.chapter))).toBe(26)
    expect(content.events.filter((e) => e.chapter === 26).flatMap((e) => e.steps.filter((s) => s.type === 'background'))).toEqual([])
    expect(content.stories.filter((st) => st.chapter === 26).flatMap((st) => st.beats.flatMap((x) => (x.type === 'scene' && x.background !== undefined ? [x.background] : [])))).toEqual(['home', 'home', 'home', 'home'])
  })

  it('章の言葉：第3部と初級を閉じる章なので、すべて終えたときの言葉（allDoneJa）は続きの章を約束しない（「準備中」と書かない）。章の終わりの文', () => {
    expect(content.chapters.find((c) => c.chapter === 26)).toMatchObject({
      titleJa: '韓国生活1年',
      goalJa: '「〜みたいです・〜ようです」の言い方と、これまでの表現を組み合わせて、1年をふり返り、感じたことを話せる。',
      allDoneJa: '韓国に来て1年。初級の韓国語を、ひととおり学びました！好きな場所で、いつでも遊び直せます',
    })
    expect(content.chapters.find((c) => c.chapter === 26)?.allDoneJa).not.toContain('準備中')
    const end = event('event_133')?.steps.at(-1)
    expect(end?.type).toBe('chapterEnd')
    const text = end?.type === 'chapterEnd' ? end.textJa : ''
    expect(text).toContain('これで、初級の韓国語を、ひととおり学びました。韓国での1年、本当におつかれさまでした！')
    expect(text).toContain('ハナから紅葉色のラグをもらいました。ハンビョルのペンライトが、カタログに並びました。')
  })

  it('実績「初級クリア」（achievement_027。第26章をクリアする・コイン120。一覧のいちばん下。GAME_SPEC 5章 第26章）：第26章のイベントをすべて終えたら達成し、第25章までなら達成しない', () => {
    expect(content.achievements.at(-1)).toMatchObject({ id: 'achievement_027', titleJa: '初級クリア', descriptionJa: '第26章をクリアする', condition: { type: 'chapterCleared', target: 26 }, coins: 120, reviewed: true })
    const ctx = { balance: content.balance, achievements: content.achievements, events: content.events, chapters: content.chapters }
    const base = createNewSave('2027-01-02T00:00:00.000Z')
    const upTo = (chapter: number) => ({ ...base, stats: { ...base.stats, levelShown: 1 }, progress: { ...base.progress, completedEvents: content.events.filter((e) => e.chapter <= chapter).map((e) => e.id) } })
    expect(settleGrowth(upTo(25), ctx).achievements).not.toContain('achievement_027')
    const done = settleGrowth(upTo(26), ctx)
    expect(done.achievements).toContain('achievement_027')
    expect(settleGrowth(done.save, ctx).achievements).toEqual([])
  })

  it('イベントの中身の順：会話は event_129 cafe_027・event_130 market_011・event_131 home_023（おはなしのあと）・event_132 home_024（おはなしのあと）。event_133 はおはなし → 日記 → コラム → 章の終わり', () => {
    expect(['event_128', 'event_129', 'event_130', 'event_131', 'event_132', 'event_133'].map((id) => [id, order(id)])).toEqual([
      ['event_128', ['story:story_096']],
      ['event_129', ['conv:cafe_027']],
      ['event_130', ['conv:market_011']],
      ['event_131', ['story:story_097', 'conv:home_023']],
      ['event_132', ['story:story_098', 'conv:home_024']],
      ['event_133', ['story:story_099', 'reading:reading_024', 'column:column_026', 'chapterEnd']],
    ])
    expect(event('event_128')?.steps.find((s) => s.type === 'learn')).toMatchObject({ grammar: ['grammar_051'] })
  })

  it('効果音は、story_096 が call・phone_message、story_097 が door_bell 2回、story_098 が toast・call、story_099 が call（新しい音はない）。先生の通話（story_096・099）は screen を書かない', () => {
    expect(Object.fromEntries(['story_096', 'story_097', 'story_098', 'story_099'].map((id) => [id, sfx(id)]))).toEqual({
      story_096: ['call', 'phone_message'],
      story_097: ['door_bell', 'door_bell'],
      story_098: ['toast', 'call'],
      story_099: ['call'],
    })
    for (const id of ['story_096', 'story_099']) expect(beats(id).some((x) => x.type === 'scene' && x.call === 'teacher' && x.screen === undefined), id).toBe(true)
  })

  it('story_096：先生の通話の枠を閉じてから、ハナのメッセージ（sign）を2つ見せる', () => {
    const b = beats('story_096')
    const close = b.findIndex((x) => x.type === 'scene' && x.call === null)
    expect(b.findIndex((x) => x.type === 'scene' && x.call === 'teacher')).toBeLessThan(close)
    expect(b.flatMap((x, i) => (x.type === 'sign' ? [i] : [])).filter((i) => i > close)).toHaveLength(2)
    expect(b.filter((x) => x.type === 'sign')).toHaveLength(2)
  })

  it('story_097：ハナの立ち絵を出し、最後の段で立ち絵を消す（character: null）。event_131 は紅葉色のラグ（furniture_070）をもらうイベント', () => {
    const st = story('story_097')
    if (st === undefined) throw new Error('story_097 がない')
    expect(st.beats.at(-1)).toEqual({ type: 'scene', character: null })
    let s = startStory(st, 'home')
    const stood = new Set<string | null>()
    for (let i = 0; i < 100 && !s.done; i++) {
      const shown = currentShown(st, s)
      stood.add(s.stage.character)
      s = shown?.kind === 'choice' ? chooseInStory(st, s, 0) : advanceStory(st, s)
    }
    expect(s.done).toBe(true)
    expect(stood.has('friend')).toBe(true)
    expect(s.stage.character).toBeNull()
    expect(content.furniture.filter((f) => f.giftEvent === 'event_131').map((f) => f.id)).toEqual(['furniture_070'])
  })

  it('story_098：立ち絵（ジフン・おかみさん）→ 立ち絵を消して一枚絵 cake_toast → 一枚絵を消してハナ → テレビの枠（ハンビョル）→ 枠を閉じてハナ → おばあさんのふつうの通話の枠（テレビの形は引き継がない）→ 枠を閉じる', () => {
    const st = story('story_098')
    if (st === undefined) throw new Error('story_098 がない')
    expect(assets.cg['cake_toast']).toBeDefined()
    let s = startStory(st, 'home')
    const seen: string[] = []
    for (let i = 0; i < 100 && !s.done; i++) {
      const shown = currentShown(st, s)
      const g = s.stage
      const now = g.image !== null ? `cg:${g.image}` : g.call !== null ? `${g.callScreen === 'tv' ? 'tv' : 'call'}:${g.call}` : `stand:${g.character ?? '-'}`
      if (seen.at(-1) !== now) seen.push(now)
      s = shown?.kind === 'choice' ? chooseInStory(st, s, 0) : advanceStory(st, s)
    }
    expect(s.done).toBe(true)
    expect(seen).toEqual(['stand:-', 'stand:cafe_staff', 'stand:market_vendor', 'cg:cake_toast', 'stand:friend', 'tv:trainee', 'stand:friend', 'call:grandmother', 'stand:friend'])
    expect(s.stage).toMatchObject({ call: null, callScreen: null, image: null })
  })

  it('story_099：先生の通話の枠を閉じてから、ナレーション3つで終わる', () => {
    const b = beats('story_099')
    const close = b.findIndex((x) => x.type === 'scene' && x.call === null)
    expect(close).toBeGreaterThan(0)
    expect(b.slice(close + 1).map((x) => x.type)).toEqual(['narration', 'narration', 'narration'])
  })

  it('家具：紅葉色のラグ（furniture_070）は event_131 でもらい、ラグの場所。ハンビョルのペンライト（furniture_071）は窓のそばで、event_133 のあとカタログで買える（320・Lv.16。区切り6 の Q5 の A）。絵がある', () => {
    expect(find('furniture_070')).toMatchObject({ slot: 'rug', giftEvent: 'event_131', image: 'autumn_rug', vocab: 'vocab_607', price: null, level: null, milestone: null })
    expect(find('furniture_071')).toMatchObject({ slot: 'window', afterEvent: 'event_133', image: 'penlight', vocab: 'vocab_609', price: 320, level: 16, milestone: null })
    for (const key of ['autumn_rug', 'penlight']) {
      expect(assets.furniture[key], key).toBeDefined()
      expect(assets.roomFurniture[key], key).toBeDefined()
    }
  })

  it('文法カード grammar_051（〜(으)ㄴ/는 것 같아요）は比べる図と表の図（吹き出しの形）', () => {
    const figs = content.grammar.find((x) => x.id === 'grammar_051')?.bubbles?.flatMap((b) => b.figures ?? [])
    expect(figs?.map((f) => f.type)).toEqual(['compare', 'table'])
    const compare = figs?.[0]
    expect(compare?.type === 'compare' ? compare.items.map((x) => x.korean) : null).toEqual(['맛있어요.', '맛있는 것 같아요.'])
    const table = figs?.[1]
    expect(table?.type === 'table' ? [table.columns, table.rows.map((r) => r.map((c) => ('korean' in c ? c.korean : c.textJa)))] : null).toEqual([
      ['したこと', '今のこと', 'これからのこと'],
      [
        ['온 것 같아요', '오는 것 같아요', '올 것 같아요'],
        ['먹은 것 같아요', '먹는 것 같아요', '먹을 것 같아요'],
      ],
    ])
  })

  it('読み物 reading_024 は日記（style: diary）。「소중해요」を本文から探す。基本ドリル「〜みたいです」（drill_029。15問）と「第3部のまとめ」（drill_030。20問。第21〜25章の文法カード grammar_041〜050 の例から2つずつ）。どちらも図はない', () => {
    const reading = content.readings.find((r) => r.id === 'reading_024')
    expect(reading).toMatchObject({ chapter: 26, style: 'diary' })
    expect(reading?.questions.some((q) => q.type === 'find' && q.answer === '소중해요')).toBe(true)
    const drill = (id: string) => content.drills.find((d) => d.id === id)
    expect(drill('drill_029')).toMatchObject({ titleJa: '「〜みたいです」' })
    expect(drill('drill_029')?.items).toHaveLength(15)
    expect(drill('drill_030')).toMatchObject({ titleJa: '第3部のまとめ' })
    expect(drill('drill_030')?.items).toHaveLength(20)
    for (const id of ['drill_029', 'drill_030']) expect(drill(id)?.figures, id).toBeUndefined()
    const plain = (s: string) => s.replace(/[.,?!]/g, '').trim()
    const cards = Array.from({ length: 10 }, (_, i) => `grammar_0${41 + i}`)
    // 1枚に2つずつ、カードの順に並ぶ（例の文に、問題の文がそのまま入っている。044 は「와, 이 떡 맛있겠어요!」の 와 を取った形）
    const items = drill('drill_030')?.items ?? []
    const inCard = (korean: string, id: string) => (content.grammar.find((g) => g.id === id)?.examples ?? []).some((e) => plain(e.korean).includes(plain(korean)))
    expect(items.map((it, i) => [it.id, inCard(it.korean, cards[Math.floor(i / 2)] ?? '')]).filter(([, ok]) => !ok)).toEqual([])
  })

  it('home_024 往復2 の不正解「인기가 정말 없을 것 같아!」へのハナの返事は、笑って伝える（smile。区切り6 の Q2 の A の教材の直し）', () => {
    const turn = findConversation('home_024')?.turns[1]
    const reply = turn?.choices?.find((c) => c.korean === '인기가 정말 없을 것 같아!')?.reply?.[0]
    expect(reply).toMatchObject({ speaker: 'friend', korean: '뭐? 하하, 아니야! 인기가 많을 거야!', expression: 'smile' })
  })
})
