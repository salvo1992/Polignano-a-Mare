export const ROOM_NAMES = {
  "1": "Suite Acies con Balcone Vista Mare",
  "2": "Suite Aquarum con Jacuzzi e Sauna Private",
} as const

// Keep the trailing space while typing so that the next word can be entered.
export function roomNameInput(value: string) {
  return value.replace(/[\s\u200B]/g, " ")
}

export function correctSuiteSpelling(text: string) {
  return text.replace(/\bAcquaroom\b/gi, "Aquarum")
}

// Recognize the original labels and names saved without spaces. Keep custom names.
export function normalizeRoomName(value: string) {
  const name = roomNameInput(value).trim().replace(/ +/g, " ")
  const compact = name.replace(/ /g, "").toLowerCase().replace("acquaroom", "aquarum")
  if (compact === "suiteaciesconbalcone" || compact === "suiteaciesconbalconevistamare") return ROOM_NAMES["1"]
  if (compact === "suiteaquarumconidromassaggio" || compact === "suiteaquarumconjacuzziesaunaprivate") return ROOM_NAMES["2"]
  return correctSuiteSpelling(name)
}
