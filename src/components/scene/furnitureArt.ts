// 家具の絵が届くまでの仮の絵（絵文字）。部屋（RoomScene）と、カタログ・持ち物の小さな絵（FurnitureThumb）で使う

const PLACEHOLDER_ART: Readonly<Record<string, string>> = {
  furniture_001: '🕰️',
  furniture_002: '🌃',
  furniture_003: '📌',
  furniture_004: '🗃️',
  furniture_005: '💐',
  furniture_006: '🪞',
  furniture_007: '🪴',
  furniture_008: '💡',
  furniture_009: '📚',
  furniture_010: '🗄️',
  furniture_011: '🛋️',
  furniture_012: '📚',
  furniture_013: '🟡',
  furniture_014: '🌱',
  furniture_015: '💨',
  furniture_016: '⭕',
  furniture_017: '🏁',
  furniture_018: '🧩',
  furniture_019: '🌙',
  furniture_020: '☁️',
  furniture_021: '🧰',
  furniture_025: '🪑',
  furniture_026: '🌐',
}

/** 家具（ID）の仮の絵。表になければ 📦 */
export function placeholderArt(furnitureId: string): string {
  return PLACEHOLDER_ART[furnitureId] ?? '📦'
}
