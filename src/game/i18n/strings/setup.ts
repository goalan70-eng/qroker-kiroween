// Area `setup`: the setup screen (task 19.1).
//
// Keys are namespaced `setup.<name>`. Placeholders are written `{name}`:
//   `{n}` the 1-based number of an AI seat.
// Reused, not duplicated: the difficulty labels (`common.difficulty.*`), the language selector (`common.language.label`,
// `common.languageName.*`) and the messages of `SEED_EMPTY` and `INVALID_CONFIG` (`error.*`).
// The identity-visibility hint states what each option does and claims nothing about the open question OQ-1.
//
// Korean text status: every Korean string here is new text and carries `// REVIEW: new text, needs native-speaker
// check`.

export const en = Object.freeze({
  'setup.title': 'New game',
  'setup.goal': 'Place your cards. When four form a code, predict their hidden sum.',

  // Seed.
  'setup.seed.label': 'Seed',
  'setup.seed.hint': 'Reuse a number or word to play the same deal.',
  'setup.seed.random': 'Random seed',

  // Human players.
  'setup.humans.legend': 'Human players',
  'setup.humans.option': '{n}',
  'setup.humans.hint': 'With two or more players the device is passed between them.',

  // AI seats.
  'setup.ai.legend': 'AI players',
  'setup.ai.label': 'Difficulty of AI {n}',
  'setup.ai.beginnerHint': 'Completes a code when it can; otherwise picks a legal move at random.',
  'setup.ai.advancedHint': 'Builds toward codes and estimates sums from visible cards.',
  'setup.ai.expertHint': 'Avoids setting up opponents and maximizes expected score from unseen cards.',
  'setup.ai.none': 'Every seat is a human player, so there is no AI difficulty to choose.',

  // Identity visibility.
  'setup.visibility.legend': 'Game mode',
  'setup.visibility.OWNER_ONLY': 'Normal',
  'setup.visibility.BLIND': 'Blind',
  'setup.blind.feedback': 'Reveal',
  'setup.blind.sum': 'Show the correct sum and points',
  'setup.blind.score': 'Show points only',
  'setup.visibility.default': '(default)',
  'setup.visibility.hint': 'Four cards start face up. Each completed group is revealed after everyone predicts.',
  'setup.visibility.blindHint': 'Only your hand is visible. Board cards stay face down.',

  'setup.advanced': 'Advanced settings',
  'setup.timer.placement': 'Card placement (seconds)',
  'setup.timer.prediction': 'Predictions per player (seconds)',
  'setup.timer.hint': 'You can still place a card or submit predictions after time runs out.',
  'setup.timer.invalid': 'Enter a whole number from 1 to {n} for each timer.',
  'setup.start': 'Start game',
} as const);

export const ko: Record<keyof typeof en, string> = Object.freeze({
  // REVIEW: new text, needs native-speaker check
  'setup.title': '새 게임',
  // REVIEW: new text, needs native-speaker check
  'setup.goal': '카드를 놓아 코드를 완성하세요. 네 장의 숨은 합은 얼마일까요?',

  // REVIEW: new text, needs native-speaker check
  'setup.seed.label': '시드',
  // REVIEW: new text, needs native-speaker check
  'setup.seed.hint': '같은 숫자나 글자를 넣으면 같은 패로 시작합니다.',
  // REVIEW: new text, needs native-speaker check
  'setup.seed.random': '무작위 시드',

  // REVIEW: new text, needs native-speaker check
  'setup.humans.legend': '사람 플레이어 수',
  // REVIEW: new text, needs native-speaker check
  'setup.humans.option': '{n}명',
  // REVIEW: new text, needs native-speaker check
  'setup.humans.hint': '두 명 이상이면 기기를 서로 넘겨 가며 플레이합니다.',

  // REVIEW: new text, needs native-speaker check
  'setup.ai.legend': 'AI 플레이어',
  // REVIEW: new text, needs native-speaker check
  'setup.ai.label': 'AI {n}의 난이도',
  // REVIEW: new text, needs native-speaker check
  'setup.ai.beginnerHint': '완성할 수 있는 코드가 있으면 완성하고, 없으면 가능한 수를 무작위로 둡니다.',
  // REVIEW: new text, needs native-speaker check
  'setup.ai.advancedHint': '코드 완성 가능성을 계산해 배치하고, 보이는 카드를 바탕으로 합을 추정합니다.',
  // REVIEW: new text, needs native-speaker check
  'setup.ai.expertHint': '상대에게 유리한 배치를 피하고, 남은 카드 확률로 기대 점수가 가장 높은 합을 예측합니다.',
  // REVIEW: new text, needs native-speaker check
  'setup.ai.none': '모든 자리가 사람 플레이어이므로 선택할 AI 난이도가 없습니다.',

  // REVIEW: new text, needs native-speaker check
  'setup.visibility.legend': '게임 모드',
  // REVIEW: new text, needs native-speaker check
  'setup.visibility.OWNER_ONLY': '일반',
  // REVIEW: new text, needs native-speaker check
  'setup.visibility.BLIND': '블라인드',
  // REVIEW: new text, needs native-speaker check
  'setup.blind.feedback': '예측 후 공개',
  // REVIEW: new text, needs native-speaker check
  'setup.blind.sum': '정답 합과 점수 공개',
  // REVIEW: new text, needs native-speaker check
  'setup.blind.score': '점수만 공개',
  // REVIEW: new text, needs native-speaker check
  'setup.visibility.default': '(기본값)',
  // REVIEW: new text, needs native-speaker check
  'setup.visibility.hint': '중앙 4장을 보고 시작합니다. 모두 예측하면 완성된 조합을 공개합니다.',
  // REVIEW: new text, needs native-speaker check
  'setup.visibility.blindHint': '내 손패만 볼 수 있고, 보드의 카드는 끝까지 뒷면입니다.',

  // REVIEW: new text, needs native-speaker check
  'setup.advanced': '상세 설정',
  // REVIEW: new text, needs native-speaker check
  'setup.timer.placement': '카드 배치 시간(초)',
  // REVIEW: new text, needs native-speaker check
  'setup.timer.prediction': '플레이어당 예측 시간(초)',
  // REVIEW: new text, needs native-speaker check
  'setup.timer.hint': '시간이 지나도 카드를 놓거나 예측을 제출할 수 있어요.',
  // REVIEW: new text, needs native-speaker check
  'setup.timer.invalid': '각 시간에 1부터 {n}까지의 정수를 입력하세요.',
  // REVIEW: new text, needs native-speaker check
  'setup.start': '게임 시작',
});
