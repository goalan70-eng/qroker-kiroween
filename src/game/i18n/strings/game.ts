// Area `game`: the texts of the composition host `ui/screens/game.ts` (task 19.4): the Seed line, the live-region and
// status texts, and the label of the top bar.
//
// Keys are namespaced `game.<name>`. Placeholders are written `{name}`: `{seed}` the public Seed of the running game,
// `{name}` a public Seat name, `{n}` a public reveal number. No text names a card, a Guess or a point value.
// The help and abandon opener labels are owned by `help.open` and `abandon.open`; the banner by `common.provisionalScoring`.
//
// Korean text status: every Korean string here is new text and carries `// REVIEW: new text, needs native-speaker
// check`.
export const en = Object.freeze({
  'game.bar.label': 'Game controls',
  'game.fullscreen.enter': 'Enter fullscreen',
  'game.fullscreen.exit': 'Exit fullscreen',
  'game.fullscreen.failed': 'The browser could not switch fullscreen mode.',
  'game.audio.open': 'Sound',
  'game.audio.title': 'Sound settings',
  'game.audio.bgm': 'BGM',
  'game.audio.track': 'BGM track',
  'game.audio.trackOff': 'Off',
  'game.audio.sfx': 'Sound effects',
  'game.audio.mute': 'Mute',
  'game.audio.unmute': 'Unmute',
  'game.audio.bgmPending': 'No BGM track loaded yet.',
  'game.audio.add': 'Add music',
  'game.audio.remove': 'Remove',
  'game.audio.savedDurable': 'Saved in this browser for future visits.',
  'game.audio.savedSession': 'Playing for this session only (browser storage unavailable).',
  'game.audio.errorTooLarge': 'Audio file must be {n} MB or smaller.',
  'game.audio.errorDecode': 'Could not read that audio file.',
  'game.seed': 'Seed: {seed}',
  // Live region (aria-live="polite"): public turn and phase changes only.
  'game.live.turn': 'Turn: {name}.',
  'game.live.guess': 'Guess phase.',
  'game.live.reveal': 'Reveal {n} is shown.',
  'game.live.ended': 'The game is over.',
  'game.live.gate': 'Pass the device to {name}.',
  // Status text while an AI Seat acts and nothing private is shown.
  'game.status.aiTurn': '{name} is thinking.',
  'game.status.aiGuess': 'The AI players are submitting their Guesses.',
} as const);

export const ko: Record<keyof typeof en, string> = Object.freeze({
  // REVIEW: new text, needs native-speaker check
  'game.bar.label': '게임 메뉴',
  // REVIEW: new text, needs native-speaker check
  'game.fullscreen.enter': '전체 화면으로 보기',
  // REVIEW: new text, needs native-speaker check
  'game.fullscreen.exit': '전체 화면 해제',
  // REVIEW: new text, needs native-speaker check
  'game.fullscreen.failed': '브라우저에서 전체 화면을 전환할 수 없습니다.',
  // REVIEW: new text, needs native-speaker check
  'game.audio.open': '음향',
  // REVIEW: new text, needs native-speaker check
  'game.audio.title': '음향 설정',
  // REVIEW: new text, needs native-speaker check
  'game.audio.bgm': '배경음악',
  // REVIEW: new text, needs native-speaker check
  'game.audio.track': '배경음악 곡',
  // REVIEW: new text, needs native-speaker check
  'game.audio.trackOff': '사용 안 함',
  // REVIEW: new text, needs native-speaker check
  'game.audio.sfx': '효과음',
  // REVIEW: new text, needs native-speaker check
  'game.audio.mute': '음소거',
  // REVIEW: new text, needs native-speaker check
  'game.audio.unmute': '음소거 해제',
  // REVIEW: new text, needs native-speaker check
  'game.audio.bgmPending': '배경음악 파일이 아직 추가되지 않았습니다.',
  // REVIEW: new text, needs native-speaker check
  'game.audio.add': '내 음악 추가',
  // REVIEW: new text, needs native-speaker check
  'game.audio.remove': '삭제',
  // REVIEW: new text, needs native-speaker check
  'game.audio.savedDurable': '이 브라우저에 저장되어 다음에도 유지됩니다.',
  // REVIEW: new text, needs native-speaker check
  'game.audio.savedSession': '이번 세션에서만 재생됩니다(브라우저 영구 저장 불가).',
  // REVIEW: new text, needs native-speaker check
  'game.audio.errorTooLarge': '오디오 파일은 {n}MB 이하여야 합니다.',
  // REVIEW: new text, needs native-speaker check
  'game.audio.errorDecode': '오디오 파일을 읽을 수 없습니다.',
  // REVIEW: new text, needs native-speaker check
  'game.seed': '시드: {seed}',
  // REVIEW: new text, needs native-speaker check
  'game.live.turn': '현재 차례: {name}',
  // REVIEW: new text, needs native-speaker check
  'game.live.guess': '예측값 입력 단계입니다.',
  // REVIEW: new text, needs native-speaker check
  'game.live.reveal': '공개 {n}회차 결과가 표시됩니다.',
  // REVIEW: new text, needs native-speaker check
  'game.live.ended': '게임이 끝났습니다.',
  // REVIEW: new text, needs native-speaker check
  'game.live.gate': '기기를 {name}에게 넘겨 주세요.',
  // REVIEW: new text, needs native-speaker check
  'game.status.aiTurn': '{name}이(가) 생각하고 있습니다.',
  // REVIEW: new text, needs native-speaker check
  'game.status.aiGuess': 'AI 플레이어가 예측값을 제출하고 있습니다.',
});
