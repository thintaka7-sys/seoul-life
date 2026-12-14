import { Button } from '../components/Button'
import { ScreenLayout } from '../components/ScreenLayout'
import { useGame } from '../app/GameContext'
import { HOWTO_SECTIONS, splitBold, type HowtoBlock } from '../app/howtoText'

/** 文の太字（**…**）を strong にする */
function Rich({ text }: { text: string }) {
  return (
    <>
      {splitBold(text).map((part, i) => (part.bold ? <strong key={i}>{part.text}</strong> : <span key={i}>{part.text}</span>))}
    </>
  )
}

function Block({ block }: { block: HowtoBlock }) {
  if (block.kind === 'p') {
    return (
      <p>
        <Rich text={block.text} />
      </p>
    )
  }
  const items = block.items.map((item, i) => (
    <li key={i}>
      <Rich text={item} />
    </li>
  ))
  return block.kind === 'ol' ? <ol className="howto__list">{items}</ol> : <ul className="howto__list">{items}</ul>
}

/**
 * 遊び方（Phase 6 区切り5）。タイトル画面と設定の画面から開く。今の画面の上に重ねて出し、閉じると元の画面に戻る。
 * 見出しごとに開け閉めでき、最初の「このゲームについて」だけ開いておく（区切り5 の計画 Q1）
 */
export function HowtoPage() {
  const { dispatch } = useGame()
  const close = () => dispatch({ type: 'closeHowto' })
  return (
    <ScreenLayout title="遊び方" back={{ onClick: close }} footer={<Button onClick={close}>戻る</Button>}>
      <div className="panel howto">
        {HOWTO_SECTIONS.map((section, i) => (
          <details key={section.heading} className="howto__section" open={i === 0}>
            <summary className="howto__summary">{section.heading}</summary>
            <div className="howto__content">
              {section.blocks.map((block, j) => (
                <Block key={j} block={block} />
              ))}
            </div>
          </details>
        ))}
      </div>
    </ScreenLayout>
  )
}
