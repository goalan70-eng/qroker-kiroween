// Area `setup`: the setup screen (task 19.1).
//
// Keys are namespaced `setup.<name>`. Placeholders are written `{name}`:
//   `{n}` the 1-based number of an AI seat or the prediction error.
//   `{hands}` and `{codes}` the allowed ranges for the starting hand and completed-code target.
// Reused, not duplicated: the difficulty labels (`common.difficulty.*`), the language selector (`common.language.label`,
// `common.languageName.*`) and the messages of `SEED_EMPTY` and `INVALID_CONFIG` (`error.*`).
// The identity-visibility hint states what each option does and claims nothing about the open question OQ-1.
//
// Korean text status: every Korean string here is new text and carries `// REVIEW: new text, needs native-speaker
// check`.

export const en = Object.freeze({
  'setup.title': 'New game',
  'setup.goal': 'Place cards to form a code.',
  'setup.goalGuess': 'Guess the sum of its four cards.',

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
  'setup.ai.label': 'AI {n} difficulty',
  'setup.ai.beginnerHint': 'Completes a code, or plays randomly.',
  'setup.ai.advancedHint': 'Builds codes and reads visible cards.',
  'setup.ai.expertHint': 'Blocks rivals and weighs unseen cards.',
  'setup.ai.none': 'Every seat is a human player, so there is no AI difficulty to choose.',

  // Identity visibility.
  'setup.visibility.legend': 'Game mode',
  'setup.visibility.OWNER_ONLY': 'Normal',
  'setup.visibility.BLIND': 'Blind',
  'setup.blind.feedback': 'Reveal',
  'setup.blind.sum': 'Show the correct sum and points',
  'setup.blind.score': 'Show points only',
  'setup.visibility.default': '(default)',
  'setup.visibility.hint': 'Four cards start face up. Each completed code is revealed after everyone predicts.',
  'setup.visibility.blindHint': 'Only your hand is visible. Board cards stay face down.',

  'setup.advanced': 'Advanced settings',
  'setup.timer.legend': 'Time per player',
  'setup.rules.legend': 'Game rules',
  'setup.order.label': 'Play order',
  'setup.order.method': 'Order method',
  'setup.order.manual': 'Set manually',
  'setup.order.random': 'Random',
  'setup.order.position': 'Turn {n}',
  'setup.order.manualHint': 'Choose a player for a turn to swap positions. The same order repeats throughout the game.',
  'setup.order.randomHint': 'All four positions are drawn once at the start. The same order repeats throughout the game.',
  'setup.rules.hand': 'Starting hand size',
  'setup.rules.codes': 'Completed codes to end the game',
  'setup.rules.hint': 'An empty deck or hand can end the game early. Dealing 12 cards per player leaves the deck empty, so the game ends after the first placement.',
  'setup.rules.invalid': 'Enter a whole number from {hands} for the starting hand and from {codes} for the code target.',
  'setup.score.legend': 'Scoring',
  'setup.score.exact': 'Exact',
  'setup.score.error': 'Off by {n}',
  'setup.score.bonus': 'Empty-hand bonus',
  'setup.score.hint': 'A bigger miss cannot score more than a smaller one. Misses beyond those listed score 0.',
  'setup.score.invalid': 'Enter non-negative scores from highest to lowest. An exact prediction must score above 0.',
  'setup.score.reset': 'Restore default rules',
  'setup.timer.placement': 'Placement (s)',
  'setup.timer.prediction': 'Prediction (s)',
  'setup.timer.unlimited': 'Unlimited',
  'setup.timer.hint': 'When time runs out, the game places a random card in a legal space or submits a random guess for each code.',
  'setup.timer.invalid': 'Enter a whole number from 1 to {n} for each timer.',
  'setup.start': 'Start game',
} as const);

export const ko: Record<keyof typeof en, string> = Object.freeze({
  // REVIEW: new text, needs native-speaker check
  'setup.title': '새 게임',
  // REVIEW: new text, needs native-speaker check
  'setup.goal': '카드를 놓아 조합을 완성하세요.',
  // REVIEW: new text, needs native-speaker check
  'setup.goalGuess': '네 장의 숨은 합을 맞혀 보세요.',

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
  'setup.ai.beginnerHint': '조합을 완성하거나 무작위로 둡니다.',
  // REVIEW: new text, needs native-speaker check
  'setup.ai.advancedHint': '조합을 만들고 보이는 카드로 합을 추정합니다.',
  // REVIEW: new text, needs native-speaker check
  'setup.ai.expertHint': '상대의 완성을 막고 숨은 카드를 추정합니다.',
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
  'setup.timer.legend': '플레이어별 시간',
  // REVIEW: new text, needs native-speaker check
  'setup.rules.legend': '게임 규칙',
  // REVIEW: new text, needs native-speaker check
  'setup.order.label': '플레이 순서',
  // REVIEW: new text, needs native-speaker check
  'setup.order.method': '순서 결정 방식',
  // REVIEW: new text, needs native-speaker check
  'setup.order.manual': '직접 지정',
  // REVIEW: new text, needs native-speaker check
  'setup.order.random': '무작위',
  // REVIEW: new text, needs native-speaker check
  'setup.order.position': '{n}번째',
  // REVIEW: new text, needs native-speaker check
  'setup.order.manualHint': '플레이어를 선택하면 기존 순서와 자리를 맞바꿉니다. 정한 순서가 게임 내내 반복됩니다.',
  // REVIEW: new text, needs native-speaker check
  'setup.order.randomHint': '게임 시작 시 네 명의 순서를 한 번 섞고, 정해진 순서가 게임 내내 반복됩니다.',
  // REVIEW: new text, needs native-speaker check
  'setup.rules.hand': '첫 손패 수',
  // REVIEW: new text, needs native-speaker check
  'setup.rules.codes': '게임 종료에 필요한 완성 조합 수',
  // REVIEW: new text, needs native-speaker check
  'setup.rules.hint': '목표 조합 수에 도달하기 전에 덱이나 손패가 소진되면 게임이 끝날 수 있습니다. 첫 손패를 12장으로 설정하면 덱이 비어 있어 첫 배치 후 게임이 끝납니다.',
  // REVIEW: new text, needs native-speaker check
  'setup.rules.invalid': '첫 손패는 {hands}장, 종료에 필요한 완성 조합은 {codes}개 범위에서 정수로 입력하세요.',
  // REVIEW: new text, needs native-speaker check
  'setup.score.legend': '점수 설정',
  // REVIEW: new text, needs native-speaker check
  'setup.score.exact': '정답',
  // REVIEW: new text, needs native-speaker check
  'setup.score.error': '오차 {n}',
  // REVIEW: new text, needs native-speaker check
  'setup.score.bonus': '손패 소진 보너스',
  // REVIEW: new text, needs native-speaker check
  'setup.score.hint': '오차가 커질수록 점수가 높아질 수 없습니다. 표에 없는 오차는 0점입니다.',
  // REVIEW: new text, needs native-speaker check
  'setup.score.invalid': '0 이상의 점수를 큰 값부터 입력하세요. 정답 점수는 0보다 커야 합니다.',
  // REVIEW: new text, needs native-speaker check
  'setup.score.reset': '상세 설정 기본값으로 되돌리기',
  // REVIEW: new text, needs native-speaker check
  'setup.timer.placement': '배치 시간(초)',
  // REVIEW: new text, needs native-speaker check
  'setup.timer.prediction': '예측 시간(초)',
  // REVIEW: new text, needs native-speaker check
  'setup.timer.unlimited': '무제한',
  // REVIEW: new text, needs native-speaker check
  'setup.timer.hint': '시간이 끝나면 카드를 무작위로 골라 놓을 수 있는 칸에 배치하거나, 조합마다 예측값을 무작위로 제출합니다.',
  // REVIEW: new text, needs native-speaker check
  'setup.timer.invalid': '각 시간에 1부터 {n}까지의 정수를 입력하세요.',
  // REVIEW: new text, needs native-speaker check
  'setup.start': '게임 시작',
});
