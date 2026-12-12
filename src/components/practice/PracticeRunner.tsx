import { useEffect, useRef, useState, type ReactNode } from 'react'
import { missedFromPractice } from '../../learning/feedback/missed'
import type { PracticeQuestion } from '../../learning/practice/questions'
import { answerRound, correctCount, currentQuestion, isRetry, missedQuestions, nextQuestion, startRound, type PracticeRound } from '../../learning/practice/round'
import { MissedList } from './AnswerFeedback'
import { PracticeQuestionView } from './PracticeQuestionView'

interface PracticeRunnerProps {
  questions: readonly PracticeQuestion[]
  /** 間違えた問題を最後にもう一度出すか */
  retry: boolean
  /** 最初の出題に答えたとき（もう一度出した問題では呼ばない） */
  onAnswer: (key: string, correct: boolean) => void
  /** すべて終えたときに出すもの（結果の下） */
  finish: (round: PracticeRound) => ReactNode
  /** すべて終えたときに1回だけ呼ぶ（記録・スタンプのため） */
  onFinish?: (round: PracticeRound) => void
  /** 結果の見出しの下に出すもの（章末テストの合否など） */
  summary?: (round: PracticeRound) => ReactNode
  /** 結果の見出し（省略したら「おつかれさまでした」） */
  resultTitle?: (round: PracticeRound) => ReactNode
  /**
   * 問題の上に出す見出し（単語の小テストの「覚えたか確かめよう（1 / 5）」など）。
   * 渡したときは、問題の中の番号（1 / 5）は出さない（見出しに入れる）
   */
  header?: (info: QuestionHeaderInfo) => ReactNode
}

/** 問題の上の見出しに使う情報 */
export interface QuestionHeaderInfo {
  /** 番号（「1 / 5」・「もう一度 1 / 2」） */
  position: string
  /** 最初の問題か */
  first: boolean
  /** 「もう一度」の最初の問題か */
  retryStart: boolean
}

/** 1回分の問題を順に出し、終わったら結果を見せる */
export function PracticeRunner({ questions, retry, onAnswer, finish, onFinish, summary, resultTitle, header }: PracticeRunnerProps) {
  const [round, setRound] = useState(() => startRound(questions, retry))
  const q = currentQuestion(round)
  const finished = q === undefined
  // 最新の onFinish を使いつつ、終えたときに1回だけ呼ぶ
  const onFinishRef = useRef(onFinish)
  useEffect(() => {
    onFinishRef.current = onFinish
  })
  useEffect(() => {
    if (finished && round.firstCount > 0) onFinishRef.current?.(round)
    // round は終えた時点のものだけを使う（終えた後は変わらない）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished])

  if (q === undefined) {
    const missed = missedQuestions(round).map((m) => missedFromPractice(m.question, m.given, `q${m.index}`))
    return (
      <section className="panel result" aria-live="polite">
        <p className="correct">{resultTitle?.(round) ?? 'おつかれさまでした'}</p>
        <p>
          {round.firstCount}問中 {correctCount(round)}問正解
        </p>
        {summary?.(round)}
        {missed.length > 0 && <p className="muted small">間違えた問題は、明日の復習にもう一度出ます。</p>}
        <MissedList items={missed} />
        {finish(round)}
      </section>
    )
  }

  const retrying = isRetry(round)
  const last = round.index === round.questions.length - 1
  const willRetry = retry && round.index === round.firstCount - 1 && round.results.some((r) => !r.correct)
  const position = retrying ? `もう一度 ${round.index - round.firstCount + 1} / ${round.questions.length - round.firstCount}` : `${round.index + 1} / ${round.firstCount}`
  const view = (
    <PracticeQuestionView
      key={round.index}
      q={q}
      position={header === undefined ? position : ''}
      onAnswered={(correct, given) => {
        if (!retrying) onAnswer(q.key, correct)
        setRound((r) => answerRound(r, correct, given))
      }}
      onNext={() => setRound((r) => nextQuestion(r, Math.random))}
      nextLabel={last && !willRetry ? '結果を見る' : '次へ'}
    />
  )
  if (header === undefined) return view
  return (
    <>
      {header({ position, first: round.index === 0, retryStart: retrying && round.index === round.firstCount })}
      {view}
    </>
  )
}
