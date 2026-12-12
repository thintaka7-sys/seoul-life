import { useState } from 'react'
import { nowIso, useGame } from '../../app/GameContext'
import { useSpeechStatus } from '../../app/hooks'
import { Button } from '../../components/Button'
import { ListenButtons } from '../../components/practice/AnswerFeedback'
import { ScreenLayout } from '../../components/ScreenLayout'
import { TeacherSays } from '../../components/TeacherCall'
import { content, findVocab } from '../../data'
import type { Vocab } from '../../data/types'
import { NOTE_HINT_HELP, NOTE_INTRO } from './noteText'
import { countMarks, noteChapters, noteRangeWords, pickNoteWords, type NoteMark, type NoteRange } from '../../learning/note/note'

const MARKS: readonly { mark: NoteMark; label: string }[] = [
  { mark: 'good', label: '○ 書けた' },
  { mark: 'close', label: '△ 少し違った' },
  { mark: 'miss', label: '× 書けなかった' },
]

type Phase =
  | { name: 'intro' }
  | { name: 'range' }
  | { name: 'question'; range: NoteRange; words: Vocab[]; index: number; revealed: boolean; marks: { id: string; mark: NoteMark }[] }
  | { name: 'result'; range: NoteRange; marks: { id: string; mark: NoteMark }[] }

/** ノートの書き取り（GAME_SPEC 4-12）。紙のノートに書いて、自分で ○・△・× を付ける。今日の復習・図鑑には入れない */
export function NotePage() {
  const { state, dispatch } = useGame()
  const speech = useSpeechStatus()
  const save = state.save
  const audio = speech.state === 'available'
  const [phase, setPhase] = useState<Phase>(() => (save?.note.introSeen === true ? { name: 'range' } : { name: 'intro' }))
  const close = () => dispatch({ type: 'closeStudyScene' })

  const source = {
    vocabularyIds: content.vocabulary.map((v) => v.id),
    events: content.events,
    learned: save?.learning.words ?? {},
    retry: save?.note.retry ?? [],
  }
  const wordsIn = (range: NoteRange) => noteRangeWords(range, source)

  function start(range: NoteRange) {
    const ids = pickNoteWords(wordsIn(range), source.retry, content.balance.noteQuestions, Math.random)
    const words = ids.flatMap((id) => findVocab(id) ?? [])
    if (words.length === 0) {
      setPhase({ name: 'range' })
      return
    }
    setPhase({ name: 'question', range, words, index: 0, revealed: false, marks: [] })
    window.scrollTo(0, 0)
  }

  function mark(m: NoteMark) {
    if (phase.name !== 'question') return
    const word = phase.words[phase.index]
    if (word === undefined) return
    const marks = [...phase.marks, { id: word.id, mark: m }]
    if (phase.index + 1 < phase.words.length) {
      setPhase({ ...phase, index: phase.index + 1, revealed: false, marks })
    } else {
      dispatch({ type: 'noteFinished', marks, now: nowIso() })
      setPhase({ name: 'result', range: phase.range, marks })
    }
    window.scrollTo(0, 0)
  }

  const inQuestion = phase.name === 'question'
  return (
    <ScreenLayout eyebrow="学習" title="ノートに書く" back={inQuestion ? undefined : { onClick: close }} footer={<Button onClick={close}>戻る</Button>}>
      {phase.name === 'intro' && (
        <section className="panel note-intro">
          <TeacherSays paragraphs={NOTE_INTRO} />
          <Button
            variant="primary"
            onClick={() => {
              dispatch({ type: 'noteIntroSeen', now: nowIso() })
              setPhase({ name: 'range' })
            }}
          >
            はじめる
          </Button>
        </section>
      )}
      {phase.name === 'range' && <RangeSelect audio={audio} wordsIn={wordsIn} onStart={start} onIntro={() => setPhase({ name: 'intro' })} />}
      {phase.name === 'question' && phase.words[phase.index] !== undefined && (
        <NoteQuestion
          key={phase.index}
          word={phase.words[phase.index] as Vocab}
          position={`${phase.index + 1} / ${phase.words.length}`}
          audio={audio}
          hint={state.settings.noteHint || !audio}
          revealed={phase.revealed}
          onReveal={() => setPhase({ ...phase, revealed: true })}
          onMark={mark}
        />
      )}
      {phase.name === 'result' && (
        <NoteResult
          marks={phase.marks}
          again={() => (wordsIn(phase.range).length > 0 ? start(phase.range) : setPhase({ name: 'range' }))}
          back={close}
        />
      )}
    </ScreenLayout>
  )
}

/** 範囲を選ぶ画面（日本語のヒントの切り替えも、ここに置く。設定と同じ値） */
function RangeSelect({ audio, wordsIn, onStart, onIntro }: { audio: boolean; wordsIn: (range: NoteRange) => string[]; onStart: (range: NoteRange) => void; onIntro: () => void }) {
  const { state, dispatch } = useGame()
  const retry = wordsIn({ kind: 'retry' }).length
  const all = wordsIn({ kind: 'all' }).length
  const chapters = noteChapters(content.events)
  return (
    <section className="panel note-range">
      <p className="step-heading">どの言葉を書きますか？</p>
      <div className="note-range__list">
        {retry > 0 && (
          <Button variant="primary" onClick={() => onStart({ kind: 'retry' })}>
            もう一度書く（{retry}語）
          </Button>
        )}
        <Button variant={retry > 0 ? 'secondary' : 'primary'} disabled={all === 0} onClick={() => onStart({ kind: 'all' })}>
          覚えた単語ぜんぶ（{all}語）
        </Button>
        {chapters.map((chapter) => {
          const count = wordsIn({ kind: 'chapter', chapter }).length
          return (
            <Button key={chapter} disabled={count === 0} onClick={() => onStart({ kind: 'chapter', chapter })}>
              第{chapter}章の単語（{count}語）
            </Button>
          )
        })}
      </div>
      {all === 0 && <p className="muted small">覚えた単語がまだありません。物語の「覚えよう」で単語を覚えると、ここで書けます。</p>}
      <fieldset className="field">
        <legend>日本語のヒント</legend>
        {([true, false] as const).map((on) => (
          <label key={String(on)} className="radio">
            <input type="radio" name="noteHint" checked={state.settings.noteHint === on} onChange={() => dispatch({ type: 'changeSettings', settings: { ...state.settings, noteHint: on } })} />
            <span>{on ? '出す' : '出さない'}</span>
          </label>
        ))}
        <p className="muted small">{NOTE_HINT_HELP}</p>
        {!audio && <p className="muted small">この端末では読み上げが使えないので、日本語の意味をいつも出します。</p>}
      </fieldset>
      <Button className="note-range__intro" onClick={onIntro}>
        先生の説明をもう一度読む
      </Button>
    </section>
  )
}

function NoteQuestion({
  word,
  position,
  audio,
  hint,
  revealed,
  onReveal,
  onMark,
}: {
  word: Vocab
  position: string
  audio: boolean
  hint: boolean
  revealed: boolean
  onReveal: () => void
  onMark: (mark: NoteMark) => void
}) {
  return (
    <section className="panel note-paper" aria-live="polite">
      <p className="step-heading">ノート（{position}）</p>
      <p className="note-paper__lead">{audio ? '聞こえた言葉を、ノートに書きましょう。' : '日本語の意味を見て、ノートに書きましょう。'}</p>
      {audio && <ListenButtons text={word.korean} label={revealed ? 'もう一度聞く' : '聞く'} />}
      {(hint || revealed) && (
        <p className="note-paper__meaning">
          <span className="muted small">日本語の意味</span>
          <span>{word.japanese}</span>
        </p>
      )}
      {!revealed ? (
        <Button variant="primary" onClick={onReveal}>
          答えを見る
        </Button>
      ) : (
        <>
          <div className="note-answer">
            <p className="note-answer__korean" lang="ko">
              {word.korean}
            </p>
            {word.pronunciation !== '' && <p className="note-answer__reading">{word.pronunciation}</p>}
          </div>
          <div className="note-marks" role="group" aria-label="自分で付ける">
            {MARKS.map(({ mark, label }) => (
              <Button key={mark} className={`note-marks__${mark}`} onClick={() => onMark(mark)}>
                {label}
              </Button>
            ))}
          </div>
        </>
      )}
    </section>
  )
}

function NoteResult({ marks, again, back }: { marks: readonly { mark: NoteMark }[]; again: () => void; back: () => void }) {
  const counts = countMarks(marks)
  const allGood = counts.close === 0 && counts.miss === 0
  return (
    <section className="panel result note-result" aria-live="polite">
      <p className="correct">おつかれさまでした。</p>
      <p className="note-result__counts">
        ○ {counts.good}・△ {counts.close}・× {counts.miss}
      </p>
      <p>{allGood ? '全部書けました！ すばらしいです。' : '△ と × の言葉は、次の回にまた出ます。'}</p>
      <Button variant="primary" onClick={again}>
        もう1回書く
      </Button>
      <Button onClick={back}>学習の画面にもどる</Button>
    </section>
  )
}
