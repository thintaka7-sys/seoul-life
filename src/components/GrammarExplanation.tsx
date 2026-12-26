import type { Grammar, GrammarBubble } from '../data/types'
import { Figures } from './figures/Figure'
import { TeacherSays } from './TeacherCall'

/**
 * 吹き出しの形の説明（Phase 9 の前の見直し。docs/CONTENT_FORMAT.md 22章）。
 * 吹き出しごとに、上に見出しの札（あれば）、文、そのすぐ後ろに図を出す
 */
export function GrammarBubbles({ bubbles }: { bubbles: readonly GrammarBubble[] }) {
  return (
    <>
      {bubbles.map((b, i) => (
        <div key={i} className="grammar-bubble">
          <div className="teacher-says__bubble grammar-bubble__body">
            {b.headingJa !== undefined && <p className="grammar-bubble__heading">{b.headingJa}</p>}
            <p className="grammar-bubble__text">{b.textJa}</p>
          </div>
          <Figures figures={b.figures} />
        </div>
      ))}
    </>
  )
}

/**
 * 文法カードの説明（先生が話す形。GAME_SPEC 2-3）。
 * 第1部の形（explanation・つなげ方・図）は今までどおり、吹き出しの形（bubbles）は GrammarBubbles で出す
 */
export function GrammarExplanation({ grammar }: { grammar: Grammar }) {
  if (grammar.bubbles !== undefined) {
    return (
      <TeacherSays paragraphs={[]}>
        <GrammarBubbles bubbles={grammar.bubbles} />
      </TeacherSays>
    )
  }
  return (
    <TeacherSays paragraphs={grammar.explanation === undefined ? [] : [grammar.explanation]}>
      {grammar.connectionJa !== undefined && (
        <div className="learn-card__connection teacher-says__bubble">
          <p className="muted small">つなげ方</p>
          <p>{grammar.connectionJa}</p>
        </div>
      )}
      <Figures figures={grammar.figures} />
    </TeacherSays>
  )
}
