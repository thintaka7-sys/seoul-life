import type { CSSProperties } from 'react'
import { assets } from '../../data'
import { useSpeak, useSpeechStatus } from '../../app/hooks'
import type { BranchKind, BranchRoute, ChangeStage, CompareItem, Figure as FigureData, FigureLabel, TableCell } from '../../data/types'
import { splitSyllable } from '../../learning/hangul/jamo'
import { assetUrl } from '../scene/assetUrl'
import { BRANCH_KIND_LABELS } from './branch'
import { MixedKoreanText } from '../MixedKoreanText'
import { SpeakButton } from '../SpeakButton'
import { CLOCK_RADIUS, CLOCK_SIZE, clockLabel, clockNumbers, clockTicks, hourHandAngle, minuteHandAngle, pointAt } from './clock'
import { FINAL_COLORS as C, FINAL_VIEWBOX as V, finalDiagram, isBuiltInFigure, type BuiltInFigure } from './finalDiagram'

/** パッチムで止める位置の図（画面の作りで描く。絵柄は「息の出方」の絵に合わせる） */
function FinalDiagram({ kind }: { kind: BuiltInFigure }) {
  const d = finalDiagram(kind)
  const tooth = (r: { x: number; y: number; w: number; h: number }) => <rect x={r.x} y={r.y} width={r.w} height={r.h} rx={3} fill={C.teeth} stroke={C.line} strokeWidth={2} />
  return (
    <svg className="figure__svg" viewBox={`0 0 ${V.width} ${V.height}`} aria-hidden="true">
      <rect width={V.width} height={V.height} fill={C.background} />
      <path d={d.face} fill={C.skin} stroke={C.line} strokeWidth={3.5} strokeLinejoin="round" />
      <path d={d.cavity} fill={C.cavity} />
      {tooth(d.upperTooth)}
      {tooth(d.lowerTooth)}
      <path d={d.tongue} fill={C.tongue} stroke={C.line} strokeWidth={3} strokeLinejoin="round" />
      <path d={d.palate} fill="none" stroke={C.line} strokeWidth={3} strokeLinecap="round" />
      <path d={d.upperLip} fill={C.lips} stroke={C.line} strokeWidth={2.5} strokeLinejoin="round" />
      <path d={d.lowerLip} fill={C.lips} stroke={C.line} strokeWidth={2.5} strokeLinejoin="round" />
      <circle cx={d.eye.cx} cy={d.eye.cy} r={4} fill={C.line} />
      <circle cx={d.highlight.cx} cy={d.highlight.cy} r={d.highlight.r} fill="none" stroke={C.highlight} strokeWidth={3} strokeDasharray="5 4" />
    </svg>
  )
}

/** 絵のキーの絵（画面の作りで描く図か、加工済みの画像）。どちらもなければ null */
function FigureArt({ image, labels = [] }: { image: string; labels?: readonly FigureLabel[] }) {
  const picture = assets.figures[image]
  const art = isBuiltInFigure(image) ? (
    <FinalDiagram kind={image} />
  ) : picture !== undefined ? (
    <img className="figure__img" src={assetUrl(picture.src)} width={picture.width} height={picture.height} alt="" decoding="async" />
  ) : null
  if (art === null) {
    // 絵がまだないときは、札だけを並べる（CONTENT_FORMAT 23-2）
    return labels.length === 0 ? null : (
      <ul className="figure__label-list">
        {labels.map((l, i) => (
          <li key={i}>{l.textJa}</li>
        ))}
      </ul>
    )
  }
  return (
    <div className="figure__art">
      {art}
      {labels.map((l, i) => (
        <span key={i} className={`figure__label${l.arrow === undefined ? '' : ` figure__label--${l.arrow}`}`} style={{ left: `${l.x}%`, top: `${l.y}%` } as CSSProperties}>
          {l.textJa}
        </span>
      ))}
    </div>
  )
}

/** 部品 → くっついた形（result が null なら「？」。問題で使う） */
export function FormationFigure({ parts, result, resultPronunciation, noteJa }: { parts: readonly string[]; result: string | null; resultPronunciation?: string; noteJa?: string }) {
  return (
    <div className="figure figure--formation">
      <p className="formation" aria-label={`${parts.join(' と ')} をくっつけると ${result ?? '？'}`}>
        {parts.map((p, i) => (
          <span key={i} className="formation__group">
            {i > 0 && (
              <span className="formation__op" aria-hidden="true">
                ＋
              </span>
            )}
            <span className="formation__part" lang="ko">
              {p}
            </span>
          </span>
        ))}
        <span className="formation__op" aria-hidden="true">
          →
        </span>
        <span className={`formation__result${result === null ? ' formation__result--unknown' : ''}`} lang={result === null ? undefined : 'ko'}>
          {result ?? '？'}
        </span>
        {result !== null && <SpeakButton text={result} />}
      </p>
      {resultPronunciation !== undefined && result !== null && <p className="muted small formation__reading figure__reading">{resultPronunciation}</p>}
      {noteJa !== undefined && <p className="figure__caption">{noteJa}</p>}
    </div>
  )
}

/** 1音節を、子音・母音・パッチムのマスに分けて見せる（並び方は、母音の形で決める） */
function SyllableFigure({ korean, noteJa }: { korean: string; noteJa?: string }) {
  const s = splitSyllable(korean)
  if (s === null) return null
  // 縦長の母音（ㅏ など）は子音の右、横長の母音（ㅗ など）は子音の下、組み合わせた母音（ㅘ など）は両方
  const VERTICAL = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅣ'
  const HORIZONTAL = 'ㅗㅛㅜㅠㅡ'
  const layout = VERTICAL.includes(s.medial) ? 'side' : HORIZONTAL.includes(s.medial) ? 'below' : 'both'
  return (
    <div className="figure figure--syllable">
      <div className="syllable-figure">
        <span className="syllable-figure__whole" lang="ko">
          {korean}
        </span>
        <span className="formation__op" aria-hidden="true">
          ＝
        </span>
        <div className={`syllable-grid syllable-grid--${layout}${s.final === null ? '' : ' syllable-grid--final'}`}>
          <span className="syllable-grid__cell syllable-grid__cell--initial" lang="ko">
            {s.initial}
          </span>
          <span className="syllable-grid__cell syllable-grid__cell--medial" lang="ko">
            {s.medial}
          </span>
          {s.final !== null && (
            <span className="syllable-grid__cell syllable-grid__cell--final" lang="ko">
              {s.final}
            </span>
          )}
        </div>
        <SpeakButton text={korean} />
      </div>
      <ul className="syllable-figure__legend">
        <li className="syllable-figure__key syllable-figure__key--initial">
          子音 <span lang="ko">{s.initial}</span>
        </li>
        <li className="syllable-figure__key syllable-figure__key--medial">
          母音 <span lang="ko">{s.medial}</span>
        </li>
        {s.final !== null && (
          <li className="syllable-figure__key syllable-figure__key--final">
            パッチム <span lang="ko">{s.final}</span>
          </li>
        )}
      </ul>
      {noteJa !== undefined && <p className="figure__caption">{noteJa}</p>}
    </div>
  )
}

/** 比べる図で、空白で折らない短い項目の長さ（空白を含めた文字数。global.css の .compare__word--short） */
const COMPARE_SHORT = 6
/** 比べる図で、項目を縦に並べる長さ（空白を含めた文字数。これ以上の項目が1つでもあれば縦。global.css の .compare--stack。
 *  第22章までの比べる図はどれも10文字以下。第23章の文の比べ〔비가 왔기 때문에 우산을 샀어요 など〕は、横に並べると幅375で1語ずつ折れて読みにくい。Phase 10 区切り3 の Q2 の A） */
export const COMPARE_STACK = 11

function CompareFigure({ items, captionJa }: { items: readonly CompareItem[]; captionJa?: string }) {
  const stack = items.some((item) => item.korean.length >= COMPARE_STACK)
  return (
    <div className="figure figure--compare">
      <ul className={`compare compare--${items.length}${stack ? ' compare--stack' : ''}`}>
        {items.map((item, i) => (
          <li key={i} className={`compare__item${item.image === undefined ? '' : ' compare__item--art'}`}>
            {item.image !== undefined && <FigureArt image={item.image} />}
            <p className={`compare__word${item.korean.length <= COMPARE_SHORT ? ' compare__word--short' : ''}`}>
              <span lang="ko">{item.korean}</span>
              <SpeakButton text={item.korean} />
            </p>
            <p className="muted small figure__reading">{item.pronunciation}</p>
            {item.noteJa !== undefined && <p className="compare__note">{item.noteJa}</p>}
          </li>
        ))}
      </ul>
      {captionJa !== undefined && <p className="figure__caption">{captionJa}</p>}
    </div>
  )
}

/** アナログ時計（文字盤の数字・目盛り・針は画面の作りで描く）と、下に時刻の韓国語・読み */
function ClockFigure({ hour, minute, korean, pronunciation, noteJa }: { hour: number; minute: number; korean: string; pronunciation: string; noteJa?: string }) {
  const center = CLOCK_SIZE / 2
  const hourEnd = pointAt(hourHandAngle(hour, minute), CLOCK_RADIUS.hourHand)
  const minuteEnd = pointAt(minuteHandAngle(minute), CLOCK_RADIUS.minuteHand)
  return (
    <div className="figure figure--clock" data-hour={hour} data-minute={minute}>
      <svg className="clock" viewBox={`0 0 ${CLOCK_SIZE} ${CLOCK_SIZE}`} role="img" aria-label={clockLabel(hour, minute)}>
        <circle className="clock__face" cx={center} cy={center} r={CLOCK_RADIUS.face} />
        {clockTicks().map((t, i) => (
          <line key={i} className={t.hour ? 'clock__tick clock__tick--hour' : 'clock__tick'} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} />
        ))}
        {clockNumbers().map((n) => (
          <text key={n.n} className="clock__number" x={n.x} y={n.y} textAnchor="middle" dominantBaseline="central">
            {n.n}
          </text>
        ))}
        <line className="clock__hand clock__hand--hour" x1={center} y1={center} x2={hourEnd.x} y2={hourEnd.y} />
        <line className="clock__hand clock__hand--minute" x1={center} y1={center} x2={minuteEnd.x} y2={minuteEnd.y} />
        <circle className="clock__pin" cx={center} cy={center} r={5} />
      </svg>
      <p className="compare__word">
        <span lang="ko">{korean}</span>
        <SpeakButton text={korean} />
      </p>
      <p className="muted small figure__reading">{pronunciation}</p>
      {noteJa !== undefined && <p className="compare__note">{noteJa}</p>}
    </div>
  )
}

/** 分かれ道（上に「何を見て決めるか」、道ごとに「条件 → 付ける形 → 例」）。PC は道を横に、狭い画面は縦に並べる */
function BranchFigure({ kind, questionJa, routes, noteJa }: { kind?: BranchKind; questionJa: string; routes: readonly BranchRoute[]; noteJa?: string }) {
  return (
    <div className={`figure figure--branch${kind === undefined ? '' : ` branch--${kind}`}`}>
      {kind !== undefined && <p className="branch__kind">{BRANCH_KIND_LABELS[kind]}</p>}
      <p className="branch__question">{questionJa}</p>
      <ul className={`branch__routes branch__routes--${routes.length}`}>
        {routes.map((r, i) => (
          <li key={i} className="branch__route">
            <p className="branch__head">
              <span className="branch__condition">{r.conditionJa}</span>
              <span className="formation__op" aria-hidden="true">
                →
              </span>
              <span className="branch__form" lang="ko">
                {r.form}
              </span>
            </p>
            <ul className="branch__examples">
              {r.examples.map((e, j) => (
                <li key={j} className="branch__example">
                  <span className="branch__example-text">
                    {e.base !== undefined && (
                      <>
                        <span lang="ko">{e.base}</span>
                        <span className="formation__op" aria-hidden="true">
                          {' → '}
                        </span>
                      </>
                    )}
                    <span lang="ko" className="branch__example-korean">
                      {e.korean}
                    </span>
                    {e.pronunciation !== undefined && <span className="muted small branch__example-reading figure__reading">{e.pronunciation}</span>}
                  </span>
                  <SpeakButton text={e.korean} />
                </li>
              ))}
            </ul>
            {r.noteJa !== undefined && <p className="branch__note">{r.noteJa}</p>}
          </li>
        ))}
      </ul>
      {noteJa !== undefined && <p className="figure__caption">{noteJa}</p>}
    </div>
  )
}

/** mark の文字（最初に出てくる所）に色を付ける */
function Marked({ korean, mark }: { korean: string; mark?: string }) {
  const at = mark === undefined || mark === '' ? -1 : korean.indexOf(mark)
  if (mark === undefined || at < 0) return <>{korean}</>
  return (
    <>
      {korean.slice(0, at)}
      <mark className="change__mark">{mark}</mark>
      {korean.slice(at + mark.length)}
    </>
  )
}

/** 変化の段階（部品 → 途中の形 → 最後の形）。矢印の下に、その段階に入るときのひとこと */
function ChangeFigure({ stages, resultPronunciation }: { stages: readonly ChangeStage[]; resultPronunciation?: string }) {
  const last = stages[stages.length - 1]
  const result = last !== undefined && 'korean' in last ? last.korean : undefined
  return (
    <div className="figure figure--change">
      <ol className="change">
        {stages.map((st, i) => (
          <li key={i} className={`change__step${i === stages.length - 1 ? ' change__step--last' : ''}`}>
            {i > 0 && (
              <span className="change__arrow">
                <span className="change__arrow-mark" aria-hidden="true">
                  →
                </span>
                {st.noteJa !== undefined && <span className="change__note">{st.noteJa}</span>}
              </span>
            )}
            {'parts' in st ? (
              <span className="formation__group">
                {st.parts.map((p, j) => (
                  <span key={j} className="formation__group">
                    {j > 0 && (
                      <span className="formation__op" aria-hidden="true">
                        ＋
                      </span>
                    )}
                    <span className="formation__part" lang="ko">
                      {p}
                    </span>
                  </span>
                ))}
              </span>
            ) : (
              <span className="change__form-line">
                <span className={i === stages.length - 1 ? 'formation__result' : 'formation__part'} lang="ko">
                  <Marked korean={st.korean} {...(st.mark === undefined ? {} : { mark: st.mark })} />
                </span>
                {i === stages.length - 1 && <SpeakButton text={st.korean} />}
              </span>
            )}
          </li>
        ))}
      </ol>
      {resultPronunciation !== undefined && result !== undefined && <p className="muted small formation__reading figure__reading">{resultPronunciation}</p>}
    </div>
  )
}

/** 小さな読み上げの印（表の韓国語のマスが押せることを示す。ボタンはマス全体） */
function SpeakMark() {
  return (
    <svg className="table-fig__icon" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false">
      <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" />
      <path d="M16 8.5a4.5 4.5 0 0 1 0 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

/**
 * 表（Phase 9 区切り0）。列の見出しと、韓国語か日本語のマス。韓国語のマスは、マス全体が読み上げのボタン（高さ44px以上）。
 * 狭い画面でも表のまま出し、長い言葉はマスの中で折る（横にはみ出さない）
 */
function TableFigure({ columns, rows, captionJa }: { columns: readonly string[]; rows: readonly (readonly TableCell[])[]; captionJa?: string }) {
  const status = useSpeechStatus()
  const speak = useSpeak()
  const available = status.state === 'available'
  return (
    <div className="figure figure--table">
      <table className="table-fig">
        <thead>
          <tr>
            {columns.map((c, i) => (
              <th key={i} scope="col">
                <MixedKoreanText text={c} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (
                <td key={j} className={'korean' in cell ? 'table-fig__ko' : 'table-fig__ja'}>
                  {'korean' in cell ? (
                    <button type="button" className="table-fig__speak" onClick={() => speak(cell.korean)} disabled={!available} aria-label={`読み上げ：${cell.korean}`}>
                      <span className="table-fig__korean" lang="ko">
                        <Marked korean={cell.korean} {...(cell.mark === undefined ? {} : { mark: cell.mark })} />
                      </span>
                      <span className="table-fig__reading">
                        <SpeakMark />
                        {cell.pronunciation !== undefined && <span className="muted small figure__reading">{cell.pronunciation}</span>}
                      </span>
                    </button>
                  ) : (
                    <span className="table-fig__text">
                      <MixedKoreanText text={cell.textJa} />
                    </span>
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {captionJa !== undefined && (
        <p className="figure__caption">
          <MixedKoreanText text={captionJa} />
        </p>
      )}
    </div>
  )
}

/** 図や絵（GAME_SPEC 4-11）。文字・矢印・ハングルは画面の作りで描く */
export function Figure({ figure }: { figure: FigureData }) {
  switch (figure.type) {
    case 'image':
      return (
        <div className="figure figure--image">
          <FigureArt image={figure.image} {...(figure.labels === undefined ? {} : { labels: figure.labels })} />
          {figure.captionJa !== undefined && <p className="figure__caption">{figure.captionJa}</p>}
        </div>
      )
    case 'formation':
      return (
        <FormationFigure
          parts={figure.parts}
          result={figure.result}
          {...(figure.resultPronunciation === undefined ? {} : { resultPronunciation: figure.resultPronunciation })}
          {...(figure.noteJa === undefined ? {} : { noteJa: figure.noteJa })}
        />
      )
    case 'syllable':
      return <SyllableFigure korean={figure.korean} {...(figure.noteJa === undefined ? {} : { noteJa: figure.noteJa })} />
    case 'compare':
      return <CompareFigure items={figure.items} {...(figure.captionJa === undefined ? {} : { captionJa: figure.captionJa })} />
    case 'clock':
      return (
        <ClockFigure
          hour={figure.hour}
          minute={figure.minute}
          korean={figure.korean}
          pronunciation={figure.pronunciation}
          {...(figure.noteJa === undefined ? {} : { noteJa: figure.noteJa })}
        />
      )
    case 'branch':
      return (
        <BranchFigure
          questionJa={figure.questionJa}
          routes={figure.routes}
          {...(figure.kind === undefined ? {} : { kind: figure.kind })}
          {...(figure.noteJa === undefined ? {} : { noteJa: figure.noteJa })}
        />
      )
    case 'change':
      return <ChangeFigure stages={figure.stages} {...(figure.resultPronunciation === undefined ? {} : { resultPronunciation: figure.resultPronunciation })} />
    case 'table':
      return <TableFigure columns={figure.columns} rows={figure.rows} {...(figure.captionJa === undefined ? {} : { captionJa: figure.captionJa })} />
  }
}

/** 図を、出す順のまとまりに分ける。続いた時計の図は1つの行にまとめて横に並べる（縦に長くなりすぎないように） */
function groupFigures(figures: readonly FigureData[]): FigureData[][] {
  const groups: FigureData[][] = []
  for (const f of figures) {
    const last = groups[groups.length - 1]
    if (f.type === 'clock' && last !== undefined && last[0]?.type === 'clock') last.push(f)
    else groups.push([f])
  }
  return groups
}

/** 図を書いた順に並べる（なければ何も出さない） */
export function Figures({ figures }: { figures: readonly FigureData[] | undefined }) {
  if (figures === undefined || figures.length === 0) return null
  return (
    <div className="figures">
      {groupFigures(figures).map((group, i) =>
        group.length === 1 && group[0] !== undefined ? (
          <Figure key={i} figure={group[0]} />
        ) : (
          <div key={i} className="figures__row">
            {group.map((f, j) => (
              <Figure key={j} figure={f} />
            ))}
          </div>
        ),
      )}
    </div>
  )
}
