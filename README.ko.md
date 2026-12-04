# QRoker 큐로커

> **Kiro**를 사용해 전체 설계([스펙](.kiro/specs), [스티어링](.kiro/steering))와 반복 검증([훅](.kiro/hooks), 비공개 예측·동시 공개 테스트, [심사 요약](docs/submission/devpost-en.md#how-we-used-kiro))을 중심으로 구축한 프로젝트입니다.

큐로커 카드에는 모서리 두 곳에 무늬가 있습니다. 2×2로 놓인 네 장의 무늬가 중앙에서 만나면 코드가 완성됩니다. 각자 네 숫자의 합을 예측하고, 자기 예측이 정답에 얼마나 가까운지에 따라 점수를 받습니다. 두 사람이 정확히 맞히면 두 사람 모두 10점입니다.

**[브라우저에서 바로 플레이](https://goalan70-eng.github.io/qroker-kiroween/)** · [English](README.md) · [최신 릴리스 (`v0.3.2`)](https://github.com/goalan70-eng/qroker-kiroween/releases/tag/v0.3.2) · [심사 스냅샷 (`kiroween-2026-final`)](https://github.com/goalan70-eng/qroker-kiroween/tree/kiroween-2026-final)

공개 웹과 다운로드는 `v0.3.2`입니다. [최신 개발 브랜치 `main`](https://github.com/goalan70-eng/qroker-kiroween/tree/main)에는 실시간 점수판, 첫 예측 안내, 정리된 결과 화면, 시간 초과 시 자동 배치·예측이 추가됐습니다. 제한 시간을 설정하면 AI는 배치와 예측에서 각각 그 시간의 20%를 기다린 뒤 행동합니다.

![윗줄에 클럽 6과 180도 돌린 클럽 4, 아랫줄에 다이아몬드 Q와 스페이드 6이 놓여 있습니다. 네 장이 만나는 모서리를 확대하면 코드 하나가 보입니다. Q는 12이므로 합은 28입니다.](docs/submission/four-corners.png)

| 하고 싶은 일 | 방법 |
| --- | --- |
| 혼자 또는 함께 플레이 | 브라우저에서 **Start game**을 누르면 AI 세 명과 시작합니다. 최대 네 사람이 한 기기를 돌려가며 할 수 있습니다. 시작 화면에서 AI 난이도와 제한 시간을, 순서 설정에서 플레이 순서를, 상세 설정에서 시작 손패·목표 조합 수·점수표를 바꿀 수 있습니다. |
| 인터넷 없이 플레이 | [QRoker.html (`v0.3.2`)](https://github.com/goalan70-eng/qroker-kiroween/releases/download/v0.3.2/QRoker.html)을 내려받아 Chrome이나 Edge에서 엽니다. 카드 도안, 효과음, 기본 BGM 7곡이 모두 들어 있습니다. |
| 실물 카드로 내 점수 기록 | Android 8 이상에 [기본 APK (`0.2.32`)](https://github.com/goalan70-eng/qroker-kiroween/releases/download/v0.3.2/QRoker-Offline.apk)를 설치합니다. 점수표 편집과 점수/오차 표시 선택을 지원합니다. 예전 보관본에서 설치했다면 [보관본용 업데이트](https://github.com/goalan70-eng/qroker-kiroween/releases/download/v0.3.2/QRoker-Offline-ArchiveUpdate.apk)를 사용해야 기존 점수를 유지할 수 있습니다. |

## 첫 턴부터 채점까지

1. 손패 세 장 중 하나와 기존 카드의 상하좌우에 표시된 칸을 고릅니다. 클럽과 스페이드는 180° 돌릴 수 있습니다. 체크 표시를 누르면 배치가 확정됩니다.
2. 새 코드가 없으면 첫 턴부터 한 장을 뽑습니다. 네 카드의 모서리가 코드를 완성하면 각자 합을 예측합니다. A는 1, J는 11, Q는 12, K는 13입니다. 정확히 맞히면 10점입니다.
3. **일반 모드**에서는 중앙 네 장을 펴고 시작합니다. 모두가 예측하면 완성된 네 장과 정답 합을 공개합니다. **블라인드 모드**에서는 내 손패를 볼 수 있고 보드는 끝까지 뒷면입니다. 예측 후에는 ‘정답 합과 점수’ 또는 ‘점수만’ 중에서 선택한 정보를 보여줍니다.

**두 턴 만에 코드를 만들어 보려면** 새 게임에서 일반 모드, 사람 4명, 시드 `1`을 선택하세요. 첫 사람은 D3에 ♣6을 그대로 놓고, 두 번째 사람은 E3에 ♣4를 놓으면서 180° 돌린 뒤 확정합니다. 혼자서도 화면의 차례 넘기기를 확인하며 네 자리의 예측을 모두 입력할 수 있습니다.

실물 카드에서는 앱의 **코드 인식 → 이 코드 고정**을 차례로 누르세요. 고정되면 휴대전화를 내려놓고 4~52의 예측값을 입력해 채점합니다. 내 예측과 획득 점수를 확인할 수 있습니다. 같은 네 장을 다시 비추면 중복으로 처리합니다. 네 장 중 한 장이라도 다른 카드로 바뀌어 새 코드가 완성되면 합이 같아도 따로 채점합니다. [Android 설치·사용 안내](prototypes/android-offline-companion/README.ko.md) · [실물 카드 시험표](docs/validation/offline-reader-real-device-ko.md)

## 최신 개발 버전 실행

Node.js 24와 npm으로 `main`을 내려받아 실행할 수 있습니다. 공개 버전을 재현하려면 아래의 `main`을 `v0.3.2`로 바꾸세요.

```sh
git clone --branch main https://github.com/goalan70-eng/qroker-kiroween.git
cd qroker-kiroween
npm ci
npm run dev
```

오프라인용 HTML은 `npm run build:standalone`으로 빌드한 뒤 `dist/QRoker.html`을 열면 됩니다.

## Kiro 기반 개발과 출처

큐로커의 핵심 설계와 기반 구현은 Kiro의 스펙([`.kiro/specs/`](.kiro/specs)), 스티어링 규칙([`.kiro/steering/`](.kiro/steering)), 6개의 커맨드 훅([`.kiro/hooks/`](.kiro/hooks))을 중심으로 진행되었습니다.

- **핵심 스펙과 구현 (`tasks.meta.json` 실행 기록 보존)**: Kiro의 `qroker-game` 스펙(실행 이력이 있는 작업 37개, 완료 표시 36개)으로 52장 Optical V1 코드북, 마커 검출·복호화 파이프라인, 대규모 합성 광학 검증(168,000회 기하 스윕 오탐 0건·63,024회 비트플립 검증, 한계는 [`OPTICAL-STATUS.md`](docs/optical/OPTICAL-STATUS.md)에 명시)을 구축했습니다. `qroker-playable-game` 스펙(**`tasks.meta.json`의 실행 이력 63개**, `v0.3.2` 기준 [`tasks.md`](.kiro/specs/qroker-playable-game/tasks.md) **완료 표시 85개**; 보관된 `kiroween-2026-final` 태그 시점 58개·76개)으로 순수 TypeScript 게임 엔진, AI 전략, 헤드리스 시뮬레이션 하네스, 버전 관리 오프라인 저장/복원, 다국어화, UI 셸, 배치 인터랙션, Playwright E2E 기반 및 CI 워크플로를 구축했습니다. 세 번째 스펙(`qroker-optical-v2`)은 Optical V2 설계 제안을 담고 있습니다.
- **후속 설계·규칙 확정·밸런스 실험·프라이버시 검증**: 후반부에도 Kiro가 [Android 컴패니언 프로토타입 인수인계 설계서(0~10절)](docs/optical-v2/android-prototype-handoff.md) 작성, Rules v4(3장 손패·[덱 소진 종료 규칙](docs/validation/deck-exhaustion-rule-verification-ko.md)) 명세 확정, [블라인드·AI 조합 완성 기회 및 선공 밸런스 실험](docs/validation/kiro-ai-completion-opportunities-results-ko.md), 실기기 ScreenCheck 체크리스트 작성을 맡았습니다. 프로젝트 스티어링은 좌석별 뷰 분리(`boundaries.test.ts`로 강제), 비공개 예측 보호, 동결된 V1 코드북 보존을 규정합니다. 2026-11-29 02:21 KST에는 Kiro의 `PostTaskExec` 자동 훅이 `typecheck:game`과 `test:game` 통과 후 `passed: true`를 기록했으며([훅 검증 리포트](docs/practice-mode-p1-report.md#task-222-re-verification-run-kiro-spec-task-2026-11-29)), Kiro는 차례 넘기기·공개 타이밍·엔진 수준 24가지 제출 순서 불변성·브라우저 동시 다중 코드 채점도 검증했습니다(엔진과 브라우저 증거를 분리 기록).
- **Codex·Antigravity·Claude Code 후속 작업 구분**: Codex는 수용 테스트 보강, 승인된 규칙 v4·블라인드 모드·매치/점수/통합 설정·BGM 인트로-루프, Android 오프라인 점수 기록 앱(`0.2.30`까지), 릴리스 패키징을 담당했습니다. Antigravity는 3단계 AI(`BEGINNER`/`ADVANCED`/`EXPERT`), BGM/효과음 제어, IndexedDB 사용자 BGM 저장, Google Flow 기본 BGM 7곡 번들 및 스펙 변경 문서를 담당했습니다. Claude Code는 영어 문구 정리, 순위 순 점수표, 결과 화면 개편, `v0.3.1`·`v0.3.2` 릴리스를 담당했습니다. 이후 Claude Code가 접근성·키보드 테스트와 Expert 결정 시간 기록을 추가했고, Kiro가 23.1·23.3·23.4·24.3을 인수 기준과 대조해 검증한 뒤 구현 도구를 메모하여 체크했습니다. 각 도구의 기여 기록은 [개발 이력](docs/kiroween-development-log.md)에 분리해 유지합니다.

[전체 규칙과 점수표](PROJECT_BRIEF.md) · [빌드와 테스트](docs/practice-mode.md) · [Kiro 심사 요약(영문)](docs/submission/devpost-en.md#how-we-used-kiro) · [훅 검증 리포트](docs/practice-mode-p1-report.md#task-222-re-verification-run-kiro-spec-task-2026-11-29) · [Kiro 검증 기록](docs/validation/kiro-private-guess-reveal.md) · [개발 이력](docs/kiroween-development-log.md) · [스펙 변경 기록](docs/game/spec-delta.md) · [배포 파일 전체 (`v0.3.2`)](https://github.com/goalan70-eng/qroker-kiroween/releases/tag/v0.3.2) · [도안·효과음 출처](docs/submission/credits.md)
