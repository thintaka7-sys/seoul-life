// Phase 10 区切り0：部屋の模様替え（布団・カーテン。GAME_SPEC 6-3「部屋の模様替え」）を確かめる。
// - 「部屋を飾る」：布団・カーテンの場所は、1つでも持ってから出す（7. 布団・8. カーテン）。最初の布団・カーテンに戻せる。印・枠・44px
// - 重ね順：部屋の絵 → 布団・カーテン → 家具。自宅の背景（おはなしの場面と同じ Backdrop）にも重なる。引っ越したばかりの部屋には重ねない
// - カタログ・持ち物の小さな絵（room_ から自動で作った絵）・「試しに置いてみる」
// - 組み合わせの写真（計画の Q7）：布団・カーテンの範囲と重なる家具だけ、その家具 × 布団（またはカーテン）の全種類
//   （両方と重なる家具は 布団×カーテン の全部）を撮り、家具ごとに1枚の一覧にまとめる（e2e-output/remodel/combos/）。
//   家具をいっぱいに置いた部屋で、布団×カーテンの全部の組を 375・1280 で撮る（e2e-output/remodel/rooms/）。
//   重ならない家具は一覧（e2e-output/remodel/not-overlapping.txt）に書く。
// 布団・カーテンの家具がまだデータにないときは、場所が出ないことだけを確かめる。
// 使い方: node scripts/e2e/remodel.mjs <URL> [--no-combos]（--no-combos で組み合わせの写真を撮らない。速い）

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
import { FAST_SETTINGS, openBrowser, saveAtHome, sleep } from './browser.mjs'

const b = await openBrowser('remodel')
const { send, evaluate, check, click, freshStart, viewport, outDir, shot, layoutCheck, mainText } = b
const COMBOS = !process.argv.includes('--no-combos')

const furniture = JSON.parse(readFileSync('src/data/furniture/furniture.json', 'utf8'))
const manifest = JSON.parse(readFileSync('src/data/assets/manifest.json', 'utf8'))
const room = JSON.parse(readFileSync('src/data/game/balance.json', 'utf8')).room
const achievements = JSON.parse(readFileSync('src/data/achievements/achievements.json', 'utf8'))
const old = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString()

const coverSlots = room.slots.filter((s) => s.kind === 'cover')
const isCoverSlot = (id) => coverSlots.some((s) => s.id === id)
const cutOf = (f) => manifest.roomFurniture?.[f.image]
/** 布団・カーテンの家具（部屋の絵があるもの）。場所ごと */
const covers = Object.fromEntries(coverSlots.map((s) => [s.id, furniture.filter((f) => f.slot === s.id && cutOf(f) !== undefined)]))
const coverItems = Object.values(covers).flat()
/** 場所ごとの、布団・カーテンの絵が変える範囲（すべての種類を囲む。%） */
const union = (boxes) => {
  if (boxes.length === 0) return null
  const x0 = Math.min(...boxes.map((r) => r.x))
  const y0 = Math.min(...boxes.map((r) => r.y))
  return { x: x0, y: y0, w: Math.max(...boxes.map((r) => r.x + r.w)) - x0, h: Math.max(...boxes.map((r) => r.y + r.h)) - y0 }
}
const overlap = (a, c) => a.x < c.x + c.w && c.x < a.x + a.w && a.y < c.y + c.h && c.y < a.y + a.h
const area = (a, c) => Math.max(0, Math.min(a.x + a.w, c.x + c.w) - Math.max(a.x, c.x)) * Math.max(0, Math.min(a.y + a.h, c.y + c.h) - Math.max(a.y, c.y))
const coverArea = Object.fromEntries(coverSlots.map((s) => [s.id, union(covers[s.id].map((f) => cutOf(f).itemBox))]))
const pieces = furniture.filter((f) => !isCoverSlot(f.slot) && cutOf(f) !== undefined)
/** 家具ごとに、重なる布団・カーテンの場所 */
const touches = new Map(pieces.map((f) => [f.id, coverSlots.filter((s) => coverArea[s.id] !== null && overlap(cutOf(f).box, coverArea[s.id])).map((s) => s.id)]))

const allAchieved = Object.fromEntries(achievements.map((a) => [a.id, { at: old }]))
const ownAll = (ids) => Object.fromEntries(ids.map((id) => [id, { at: old }]))
/** 第1章を終え、引っ越しのあと。持っている家具は owned（置き場所は placement） */
const settled = (owned, placement = {}) =>
  saveAtHome({
    progress: { completedEvents: ['event_004', 'event_005', 'event_001', 'event_006'] },
    stats: { xp: 300, coins: 5000, levelShown: 3 },
    achievements: allAchieved,
    home: { owned: ownAll(owned), placement },
  })
const settings = { ...FAST_SETTINGS, lastExportAt: new Date().toISOString() }

const roomImagesLoaded = (scope) =>
  evaluate(`(async () => { for (let i = 0; i < 40; i++) { const imgs = [...document.querySelectorAll(${JSON.stringify(scope)} + ' img')]; if (imgs.length > 0 && imgs.every((im) => im.complete && im.naturalWidth > 0)) return true; await new Promise((r) => setTimeout(r, 150)) } return false })()`)

async function openRoomPage() {
  await b.continueToHome()
  await sleep(300)
  await click('部屋を飾る（家具）')
  await sleep(300)
}
const markers = () =>
  evaluate(`[...document.querySelectorAll('.room-view .room__marker')].map((m) => { const r = m.getBoundingClientRect(); const room = document.querySelector('.room-view .room').getBoundingClientRect(); return { id: m.dataset.slotMarker, label: m.getAttribute('aria-label'), w: r.width, h: r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2, inside: r.left >= room.left - 1 && r.right <= room.right + 1 && r.top >= room.top - 1 && r.bottom <= room.bottom + 1 } })`)
const slotTabs = () => evaluate(`[...document.querySelectorAll('.slot-tab')].map((t) => t.dataset.slot)`)
/** 「飾る」で、場所を選んで、家具（null なら最初の物・何も置かない）を選ぶ */
async function choose(slot, id) {
  await evaluate(`document.querySelector('.slot-tab[data-slot="${slot}"]').click()`)
  await sleep(60)
  const ok = await evaluate(`(() => { const btn = ${
    id === null
      ? `document.querySelector('.furniture-choices [data-furniture="default"]') ?? [...document.querySelectorAll('.furniture-choices button')].find((x) => x.textContent.trim() === '何も置かない')`
      : `document.querySelector('.furniture-choices [data-furniture="${id}"]')`
  }; if (!btn) return false; if (btn.getAttribute('aria-pressed') !== 'true' && !btn.disabled) btn.click(); return true })()`)
  if (!ok) throw new Error(`選べません: ${slot} → ${id}`)
  await sleep(60)
}
/** 部屋の絵（.room-view .room）の中の範囲（%）を撮る */
async function roomClip(box, file) {
  const r = await evaluate(`(() => { const e = document.querySelector('.room-view .room'); e.scrollIntoView({ block: 'start' }); const r = e.getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height } })()`)
  const pad = 2
  const x0 = Math.max(0, box.x - pad)
  const y0 = Math.max(0, box.y - pad)
  const x1 = Math.min(100, box.x + box.w + pad)
  const y1 = Math.min(100, box.y + box.h + pad)
  const clip = { x: r.x + (r.w * x0) / 100, y: r.y + (r.h * y0) / 100, width: (r.w * (x1 - x0)) / 100, height: (r.h * (y1 - y0)) / 100, scale: 1 }
  await roomImagesLoaded('.room-view')
  const data = await send('Page.captureScreenshot', { format: 'png', clip, captureBeyondViewport: true })
  const buf = Buffer.from(data.data, 'base64')
  if (file !== undefined) writeFileSync(file, buf)
  return buf
}
/** 写真を横に並べて、上に名前を書いた一覧（1枚） */
async function contactSheet(cells, file) {
  const metas = await Promise.all(cells.map((c) => sharp(c.png).metadata()))
  const H = Math.max(...metas.map((m) => m.height ?? 0))
  const label = 34
  const gap = 8
  const width = metas.reduce((s, m) => s + (m.width ?? 0) + gap, gap)
  const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;')
  let x = gap
  const parts = []
  for (const [i, c] of cells.entries()) {
    const w = metas[i]?.width ?? 0
    parts.push({ input: c.png, left: x, top: label })
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${label}"><text x="2" y="14" font-size="12" font-family="sans-serif" fill="#222">${esc(c.title[0] ?? '')}</text><text x="2" y="29" font-size="12" font-family="sans-serif" fill="#222">${esc(c.title[1] ?? '')}</text></svg>`
    parts.push({ input: Buffer.from(svg), left: x, top: 0 })
    x += w + gap
  }
  await sharp({ create: { width, height: H + label + gap, channels: 3, background: '#ffffff' } }).composite(parts).png().toFile(file)
}
const shortName = (f) => (f === null ? '最初' : f.nameJa.replace(/（試し）$/, ''))

// ---------- 布団・カーテンの家具がないとき・持っていないとき ----------
await viewport(375, 800, true)
await freshStart({ settings, save: settled(pieces.map((f) => f.id)) })
await openRoomPage()
check('[375px] 布団・カーテンを持っていなければ、「部屋を飾る」に布団・カーテンの場所を出さない（6か所）', (await slotTabs()).join() === room.slots.filter((s) => s.kind !== 'cover').map((s) => s.id).join() && (await markers()).length === 6, JSON.stringify(await slotTabs()))

if (coverItems.length === 0) {
  console.log('布団・カーテンの家具（部屋の絵があるもの）が、まだデータにありません。組み合わせは撮りません')
} else {
  const owned = [...pieces.map((f) => f.id), ...coverItems.map((f) => f.id)]
  for (const [W, H] of [
    [375, 800],
    [1280, 900],
  ]) {
    const P = `[${W}px]`
    await viewport(W, H, W < 600)
    // ---------- 1つずつ持っている：その場所だけ出る ----------
    const first = coverSlots[0]
    const firstItem = covers[first.id][0]
    await freshStart({ settings, save: settled([...pieces.map((f) => f.id), firstItem.id]) })
    await openRoomPage()
    const tabs = await slotTabs()
    check(`${P} ${first.nameJa}を1つ持つと、${first.nameJa}の場所だけ出る（7か所）`, tabs.includes(first.id) && coverSlots.slice(1).every((s) => !tabs.includes(s.id)) && tabs.length === 7, JSON.stringify(tabs))

    // ---------- 全部持っている ----------
    await freshStart({ settings, save: settled(owned) })
    await openRoomPage()
    const ms = await markers()
    const apart = ms.every((a, i) => ms.every((m, j) => i === j || Math.hypot(a.cx - m.cx, a.cy - m.cy) >= Math.max(a.w, m.w)))
    check(`${P} 部屋の印：8か所（7. 布団・8. カーテン）。44px 以上・部屋の絵の中・重ならない`, ms.length === 8 && ms.every((m) => m.w >= 44 && m.h >= 44 && m.inside) && apart && ms.some((m) => m.label === '7. 布団に使う物を選ぶ') && ms.some((m) => m.label === '8. カーテンに使う物を選ぶ'), JSON.stringify(ms))
    check(`${P} 場所の一覧：8か所。布団・カーテンは最初の物の名前`, (await slotTabs()).length === 8 && (await evaluate(`document.querySelector('.slot-tab[data-slot="bedding"]')?.innerText ?? ''`)).includes(coverSlots[0].defaultNameJa), await evaluate(`document.querySelector('.slot-tabs')?.innerText ?? ''`))
    await evaluate(`document.querySelector('.room-view .room__marker[data-slot-marker="curtain"]').click()`)
    await sleep(500)
    const panel = await evaluate(`(() => { const s = document.querySelector('section[aria-label="カーテンに使う物"]'); return s === null ? null : { title: s.querySelector('h2')?.textContent, buttons: [...s.querySelectorAll('button')].map((x) => ({ id: x.dataset.furniture, text: x.textContent, pressed: x.getAttribute('aria-pressed') })) } })()`)
    check(`${P} カーテンの印を押すと「カーテンを選ぶ」。先頭は最初のカーテン（選んである）、持っているカーテンが並ぶ。「何も置かない」はない`, panel !== null && panel.title === 'カーテンを選ぶ' && panel.buttons[0]?.id === 'default' && panel.buttons[0]?.pressed === 'true' && panel.buttons.length === covers.curtain.length + 1 && !panel.buttons.some((x) => x.text === '何も置かない'), JSON.stringify(panel))
    if (W === 375) await shot('375-01-curtain-panel')
    await layoutCheck(`${P} 部屋を飾る（布団・カーテンの場所あり）`)

    // 選ぶ → 部屋に重なる（家具より奥）→ 最初の物に戻す
    const bed = covers.bedding[0]
    const cur = covers.curtain[0]
    await choose('bedding', bed.id)
    await choose('curtain', cur.id)
    await choose('window', pieces.find((f) => f.slot === 'window')?.id ?? null)
    let saved = await b.saved()
    const order = await evaluate(`[...document.querySelectorAll('.room-view .room__cut')].map((c) => ({ id: c.dataset.furniture, z: Number(c.querySelector('.room__item').style.zIndex) }))`)
    const coverZ = order.filter((o) => o.id === bed.id || o.id === cur.id).map((o) => o.z)
    const otherZ = order.filter((o) => o.id !== bed.id && o.id !== cur.id).map((o) => o.z)
    check(`${P} 選んだ布団・カーテンが部屋に重なり、家具より奥（z-index が小さい）`, saved?.home.placement.bedding === bed.id && saved?.home.placement.curtain === cur.id && coverZ.length === 2 && otherZ.length > 0 && Math.max(...coverZ) < Math.min(...otherZ), JSON.stringify({ order, placement: saved?.home.placement }))
    check(`${P} 場所の一覧に、選んだ布団の名前`, (await evaluate(`document.querySelector('.slot-tab[data-slot="bedding"]')?.innerText ?? ''`)).includes(bed.nameJa))
    await roomImagesLoaded('.room-view')
    await shot(`${W}-02-room-with-covers`)
    // 自宅の背景（おはなしの場面と同じ Backdrop）にも重なる
    await click('戻る', { within: 'footer' }).catch(() => click('戻る'))
    await sleep(400)
    const backdrop = await evaluate(`[...document.querySelectorAll('.backdrop__room [data-furniture]')].map((e) => e.dataset.furniture)`)
    check(`${P} 自宅の背景（おはなしの場面と同じ部屋の重ね方）にも、布団・カーテンが重なる`, backdrop.includes(bed.id) && backdrop.includes(cur.id), JSON.stringify(backdrop))
    await roomImagesLoaded('.backdrop__room')
    await shot(`${W}-03-home-backdrop`)
    await click('部屋を飾る（家具）')
    await sleep(300)
    await choose('bedding', null)
    saved = await b.saved()
    check(`${P} 最初の布団に戻す：布団の置き場所が消え（最初の布団）、買った布団は持ち物に残る`, saved?.home.placement.bedding === undefined && saved?.home.owned[bed.id] !== undefined && (await evaluate(`document.querySelector('.slot-tab[data-slot="bedding"]')?.innerText ?? ''`)).includes(coverSlots[0].defaultNameJa), JSON.stringify(saved?.home.placement))
    await roomImagesLoaded('.room-view')
    await shot(`${W}-04-room-default-bedding`)

    // 持ち物：小さな絵と「使っています」
    await click('持ち物')
    await sleep(300)
    // 小さな絵が読み込まれるまで待つ（本物の絵が6つ入ると、0.3秒では読み終わらないことがある。Phase 10 区切り1）
    await roomImagesLoaded('section[aria-label="持ち物"] .furniture-thumb')
    const items = await evaluate(`[...document.querySelectorAll('section[aria-label="持ち物"] .catalog-item')].filter((li) => ${JSON.stringify(coverItems.map((f) => f.id))}.includes(li.dataset.id)).map((li) => ({ id: li.dataset.id, text: li.innerText, img: (() => { const i = li.querySelector('.furniture-thumb img'); return i !== null && i.complete && i.naturalWidth > 0 && i.getAttribute('src').includes('assets/fur/') })() }))`)
    check(`${P} 持ち物：布団・カーテンに小さな絵（room_ から作った fur/）。使っている物は「カーテンに使っています」、しまった物は「しまってあります（布団に使えます）」`, items.length === coverItems.length && items.every((i) => i.img) && items.some((i) => i.id === cur.id && i.text.includes('カーテンに使っています')) && items.some((i) => i.id === bed.id && i.text.includes('しまってあります（布団に使えます）')), JSON.stringify(items))
    if (W === 375) await shot('375-05-items')
  }

  // ---------- カタログ・試しに置いてみる（持っていない布団） ----------
  await viewport(375, 800, true)
  await freshStart({ settings, save: settled(pieces.map((f) => f.id)) })
  await openRoomPage()
  await click('カタログ')
  await sleep(300)
  const rows = await evaluate(`[...document.querySelectorAll('.catalog-item')].filter((li) => ${JSON.stringify(coverItems.map((f) => f.id))}.includes(li.dataset.id)).map((li) => ({ id: li.dataset.id, text: li.innerText, img: (() => { const i = li.querySelector('.furniture-thumb img'); return i !== null && i.complete && i.naturalWidth > 0 })() }))`)
  const sold = coverItems.filter((f) => f.giftEvent === undefined && f.afterEvent === undefined && f.milestone === null)
  check(`[375px] カタログ：売る布団・カーテン（${sold.length}点）に、小さな絵と場所の名前`, rows.length === sold.length && rows.every((r) => r.img && (r.text.includes('布団') || r.text.includes('カーテン'))), JSON.stringify(rows))
  await shot('375-06-catalog')
  if (sold.length > 0) {
    await evaluate(`document.querySelector('li[data-id="${sold[0].id}"] .catalog-item__trial').click()`)
    await sleep(400)
    const trial = await evaluate(`({ bar: document.querySelector('.trial-bar')?.innerText ?? '', placed: [...document.querySelectorAll('.room-view [data-furniture]')].map((e) => e.dataset.furniture) })`)
    check(`[375px] 試しに置いてみる：持っていない${sold[0].slot === 'bedding' ? '布団' : 'カーテン'}も部屋に重ねて見せる（セーブデータは変えない）`, trial.placed.includes(sold[0].id) && trial.bar.includes(sold[0].nameJa) && (await b.saved())?.home.owned[sold[0].id] === undefined, JSON.stringify(trial))
    await roomImagesLoaded('.room-view')
    await shot('375-07-trial')
    await click('買う（100 コイン）').catch(async () => evaluate(`[...document.querySelectorAll('.trial-bar button')].find((x) => x.textContent.startsWith('買う'))?.click()`))
    await sleep(300)
    const after = await b.saved()
    check(`[375px] 試しから買うと、その場所に置き、「…を替えました」`, after?.home.placement[sold[0].slot] === sold[0].id && (await mainText()).includes('を替えました'), JSON.stringify(after?.home.placement))
  }

  // ---------- 引っ越したばかりの部屋には重ねない ----------
  await freshStart({ settings, save: saveAtHome({ stats: { levelShown: 1 }, achievements: allAchieved, home: { owned: ownAll(coverItems.map((f) => f.id)), placement: { bedding: covers.bedding[0]?.id, curtain: covers.curtain[0]?.id } } }) })
  await b.continueToHome()
  await sleep(300)
  const moving = await evaluate(`({ src: document.querySelector('.backdrop__sharp')?.getAttribute('src') ?? '', room: !!document.querySelector('.backdrop__room') })`)
  check('[375px] 引っ越したばかり（home_moving）には、布団・カーテンを重ねない', moving.src.includes('bg/home_moving') && !moving.room, JSON.stringify(moving))

  if (COMBOS) {
    // ---------- 組み合わせの写真（Q7） ----------
    await send('Emulation.setDeviceMetricsOverride', { width: 375, height: 800, deviceScaleFactor: 2, mobile: true })
    await freshStart({ settings, save: settled(owned) })
    await openRoomPage()
    // 写真には、場所の枠・番号の印を写さない（家具と布団・カーテンの重なりだけを見る）
    await evaluate(`(() => { const st = document.createElement('style'); st.textContent = '.room-view .room__slot, .room-view .room__marker { display: none !important }'; document.head.appendChild(st); return true })()`)
    const comboDir = join(outDir, 'combos')
    mkdirSync(comboDir, { recursive: true })
    const variants = (slot) => [null, ...covers[slot]]
    const notTouching = []
    let shots = 0
    for (const f of pieces) {
      const t = touches.get(f.id) ?? []
      if (t.length === 0) {
        notTouching.push(f)
        continue
      }
      // その家具だけを置く（ほかの場所は外す）
      for (const s of room.slots.filter((x) => x.kind !== 'cover')) await choose(s.id, s.id === f.slot ? f.id : null)
      const beds = t.includes('bedding') ? variants('bedding') : [null]
      const curs = t.includes('curtain') ? variants('curtain') : [null]
      const box = union([cutOf(f).box, ...t.map((s) => coverArea[s])])
      const cells = []
      for (const bd of beds) {
        for (const ct of curs) {
          await choose('bedding', bd?.id ?? null)
          await choose('curtain', ct?.id ?? null)
          await sleep(150)
          cells.push({ png: await roomClip(box), title: [`布団：${shortName(bd)}`, `カーテン：${shortName(ct)}`] })
          shots++
        }
      }
      await contactSheet(cells, join(comboDir, `${f.id}_${f.image}.png`))
    }
    writeFileSync(join(outDir, 'not-overlapping.txt'), notTouching.map((f) => `${f.id}\t${f.image}\t${f.nameJa}\t${f.slot}`).join('\n') + '\n')
    const touching = pieces.length - notTouching.length
    check(`組み合わせの写真：重なる家具 ${touching}点（布団 ${pieces.filter((f) => (touches.get(f.id) ?? []).join() === 'bedding').length}・カーテン ${pieces.filter((f) => (touches.get(f.id) ?? []).join() === 'curtain').length}・両方 ${pieces.filter((f) => (touches.get(f.id) ?? []).length === 2).length}）で ${shots}枚。重ならない家具 ${notTouching.length}点は not-overlapping.txt`, shots > 0)

    // ---------- 家具をいっぱいに置いた部屋 × 布団・カーテンの全部の組（375・1280） ----------
    // 場所ごとに、布団・カーテンといちばん広く重なる家具を置く
    const busy = room.slots
      .filter((s) => s.kind !== 'cover')
      .map((s) => pieces.filter((f) => f.slot === s.id).sort((a, c) => coverSlots.reduce((sum, cs) => sum + (coverArea[cs.id] === null ? 0 : area(cutOf(c).box, coverArea[cs.id])), 0) - coverSlots.reduce((sum, cs) => sum + (coverArea[cs.id] === null ? 0 : area(cutOf(a).box, coverArea[cs.id])), 0))[0])
      .filter((f) => f !== undefined)
    const roomDir = join(outDir, 'rooms')
    mkdirSync(roomDir, { recursive: true })
    for (const [W, H] of [
      [375, 800],
      [1280, 900],
    ]) {
      await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: W < 600 })
      await sleep(300)
      for (const f of busy) await choose(f.slot, f.id)
      const cells = []
      for (const bd of variants('bedding')) {
        for (const ct of variants('curtain')) {
          await choose('bedding', bd?.id ?? null)
          await choose('curtain', ct?.id ?? null)
          await sleep(150)
          cells.push({ png: await roomClip({ x: 0, y: 0, w: 100, h: 100 }), title: [`布団：${shortName(bd)}`, `カーテン：${shortName(ct)}`] })
        }
      }
      await contactSheet(cells, join(roomDir, `${W}-busy-room.png`))
      check(`[${W}px] 家具をいっぱいに置いた部屋（${busy.map((f) => f.nameJa).join('・')}）× 布団・カーテンの全部の組（${cells.length}組）を撮った`, cells.length === variants('bedding').length * variants('curtain').length)
    }
  }
}

await b.finish()
