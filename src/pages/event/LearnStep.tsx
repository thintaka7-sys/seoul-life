import { useState } from 'react'
import { useGame, nowIso } from '../../app/GameContext'
import { wordAvoid } from '../../app/practice'
import { useFuriganaDisplay, useSpeechStatus } from '../../app/hooks'
import { Button } from '../../components/Button'
import { KoreanText } from '../../components/KoreanText'
import { MixedKoreanText } from '../../components/MixedKoreanText'
import { SpeakButton } from '../../components/SpeakButton'
import { SpeechNotice } from '../../components/SpeechNotice'
import { Translation } from '../../components/Translation'
import { content, findGrammar, findVocab } from '../../data'
import type { Grammar, Vocab } from '../../data/types'
import type { FuriganaDisplay } from '../../learning/furigana/furigana'
import { Figures } from '../../components/figures/Figure'
import { TeacherSays } from '../../components/TeacherCall'
import { VocabForms } from '../../components/VocabForms'
import { PracticeRunner } from '../../components/practice/PracticeRunner'
import type { PracticeQuestion } from '../../learning/practice/questions'
import { buildWordQuiz } from '../../learning/practice/wordQuizQuestions'

type Card = { kind: 'vocab'; vocab: Vocab } | { kind: 'grammar'; grammar: Grammar }

function VocabCard({ vocab, display }: { vocab: Vocab; display: FuriganaDisplay }) {
  return (
    <article className="card learn-card">
      <p className="learn-card__kind">単語</p>
      <div className="ko-row">
        <KoreanText korean={vocab.korean} reading={vocab.pronunciation} display={display} className="learn-card__word" />
        <SpeakButton text={vocab.korean} />
      </div>
      <p className="learn-card__ja">{vocab.japanese}</p>
      <VocabForms vocab={vocab} display={display} />
      {vocab.example !== undefined && vocab.examplePronunciation !== undefined && (
        <div className="learn-card__example">
          <p className="muted small">例文</p>
          <div className="ko-row">
            <KoreanText korean={vocab.example} reading={vocab.examplePronunciation} display={display} />
            <SpeakButton text={vocab.example} />
          </div>
          {vocab.exampleJapanese !== undefined && <Translation text={vocab.exampleJapanese} className="muted" />}
        </div>
      )}
    </article>
  )
}

function GrammarCard({ grammar, display }: { grammar: Grammar; display: FuriganaDisplay }) {
  return (
    <article className="card learn-card">
      <p className="learn-card__kind">文法</p>
      {/* 題は韓国語と日本語がまざるので、韓国語の部分にだけ lang="ko" を付ける（BUG-018） */}
      <h2 className="learn-card__title">
        <MixedKoreanText text={grammar.title} />
      </h2>
      <TeacherSays paragraphs={[grammar.explanation]}>
        {grammar.connectionJa !== undefined && (
          <div className="learn-card__connection teacher-says__bubble">
            <p className="muted small">つなげ方</p>
            <p>{grammar.connectionJa}</p>
          </div>
        )}
        <Figures figures={grammar.figures} />
      </TeacherSays>
      <ul className="learn-card__examples">
        {grammar.examples.map((ex) => (
          <li key={ex.korean}>
            <div className="ko-row">
              <KoreanText korean={ex.korean} reading={ex.pronunciation} display={display} />
              <SpeakButton text={ex.korean} />
            </div>
            <Translation text={ex.japanese} className="muted" />
          </li>
        ))}
      </ul>
    </article>
  )
}

/**
 * 「覚えよう」のあとの単語の小テスト（GAME_SPEC 4-2）。答えは、終えて「先へ進む」を押したときに、覚えた記録と一緒に保存する
 * （途中でアプリを閉じたら何も記録しない。開き直すと「覚えよう」の1枚目から）
 */
function WordQuiz({ questions }: { questions: readonly PracticeQuestion[] }) {
  const { dispatch } = useGame()
  return (
    <PracticeRunner
      questions={questions}
      retry
      onAnswer={() => {}}
      header={({ position, first, retryStart }) => (
        <>
          <p className="step-heading">覚えたか確かめよう（{position}）</p>
          {/* 狭い画面では読点のあとで折る（「確かめましょ／う。」のように語の途中で折れないように） */}
          {first && (
            <p className="word-quiz__lead">
              <span className="nowrap">いま覚えた単語を、</span>
              <span className="nowrap">確かめてみましょう。</span>
            </p>
          )}
          {retryStart && (
            <p className="word-quiz__lead">
              <span className="nowrap">間違えた単語を、</span>
              <span className="nowrap">もう一度確かめましょう。</span>
            </p>
          )}
        </>
      )}
      resultTitle={(round) => (round.results.every((r) => r.correct) ? '全部正解！ しっかり覚えましたね。' : 'おつかれさまでした')}
      finish={(round) => (
        <Button variant="primary" onClick={() => dispatch({ type: 'learnDone', now: nowIso(), quiz: round.results.map((r) => ({ key: r.key, correct: r.correct })) })}>
          先へ進む
        </Button>
      )}
    />
  )
}

export function LearnStep({ vocabulary, grammar, chapter }: { vocabulary: readonly string[]; grammar: readonly string[]; chapter: number }) {
  const { state, dispatch } = useGame()
  const display = useFuriganaDisplay(chapter)
  const speech = useSpeechStatus()
  const [index, setIndex] = useState(0)
  const [quiz, setQuiz] = useState<PracticeQuestion[] | null>(null)

  /** 「覚えた！」：小テストを出すときは出し、出さないときはそのまま終える（遊び直しでは出さない） */
  function done() {
    const save = state.save
    if (save !== null && state.settings.wordQuiz && state.run?.replay !== true && vocabulary.length > 0) {
      const learned = Object.keys(save.learning.words)
      const questions = buildWordQuiz({ vocabulary, chapter, learned, audio: speech.state === 'available', random: Math.random, avoid: wordAvoid }, content.vocabulary, content.events)
      if (questions.length > 0) {
        setQuiz(questions)
        window.scrollTo(0, 0)
        return
      }
    }
    dispatch({ type: 'learnDone', now: nowIso() })
  }

  if (quiz !== null) return <WordQuiz questions={quiz} />

  const cards: Card[] = [
    ...vocabulary.flatMap((id): Card[] => {
      const vocab = findVocab(id)
      return vocab === undefined ? [] : [{ kind: 'vocab', vocab }]
    }),
    ...grammar.flatMap((id): Card[] => {
      const g = findGrammar(id)
      return g === undefined ? [] : [{ kind: 'grammar', grammar: g }]
    }),
  ]
  const card = cards[index]
  const last = index >= cards.length - 1

  return (
    <>
      <p className="step-heading">
        覚えよう（{Math.min(index + 1, cards.length)} / {cards.length}）
      </p>
      <SpeechNotice />
      {card?.kind === 'vocab' && <VocabCard key={card.vocab.id} vocab={card.vocab} display={display} />}
      {card?.kind === 'grammar' && <GrammarCard key={card.grammar.id} grammar={card.grammar} display={display} />}
      <div className="nav-row">
        <Button onClick={() => setIndex((i) => Math.max(0, i - 1))} disabled={index === 0}>
          前へ
        </Button>
        {last ? (
          <Button variant="primary" onClick={done}>
            覚えた！
          </Button>
        ) : (
          <Button variant="primary" onClick={() => setIndex((i) => i + 1)}>
            次へ
          </Button>
        )}
      </div>
    </>
  )
}
