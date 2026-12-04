# QRoker 스펙 기준선 및 변경 기록 (Post-Kiroween Spec Delta)

아래 비교표는 `v0.3.3` 기준입니다. 공개 버전 `v0.3.4`에서는 데스크톱의 점수판, 예측 입력창, 공개 결과창이 보드 왼쪽 가운데에 표시됩니다. AI의 배치 대기 정책은 동일하며, 예측 대기는 설정 시간의 20%를 적용하되 최대 0.5초입니다. 예측 시간이 무제한이면 0.5초를 기다립니다.

## 1. 문서 운영 원칙

- `.kiro/specs/` 하위 3개 스펙(`qroker-playable-game`, `qroker-game`, `qroker-optical-v2`)은 **Kiroween 제출 시점의 원안 스펙 스냅샷**으로 읽기 전용 보존합니다.
- 제출 이후의 사양 변경, 기능 확장, `.kiro/`에 체크하지 않은 구현 완료 증빙, 미구현 항목의 우선순위와 의사결정은 이 문서(`docs/game/spec-delta.md`) 및 `docs/` 하위 문서에서 관리합니다.
- 검증 기록은 **자동화·합성(`node`/`happy-dom`) 테스트**와 **실제 브라우저·실기기·인쇄 카드 검증**을 구분해 남깁니다.

---

## 2. 원안 스펙 대비 승인된 변경 및 확장

| 항목 | `.kiro/specs/` 원안 | 현재 구현 (`main`) | 결정 상태 및 근거 | 주요 파일 / 커밋 |
| :-- | :-- | :-- | :-- | :-- |
| **`BEGINNER` AI 배치** | `qroker-playable-game` Req 11.1 / `design.md`: 모든 합법 배치 중 완전 균등 무작위 선택 | 완성 가능한 코드가 있으면 우선 완성하고, 없을 때만 무작위 배치 | **승인된 변경** — 초급 난이도에서도 명백한 완성 기회를 놓치지 않도록 플레이 감각 개선 | `src/game/ai/random.ts` (`71e39b4`) |
| **AI 3단계 노출 및 라벨** | `BEGINNER` / `ADVANCED` / `EXPERT` (`초급` / `고급` / `전문가`) | 3단계 모두 설정 화면에 노출, 내부 ID 및 UI 라벨을 스펙 원안대로 유지 | **원안 일치** — `BEGINNER` 동작만 위 항목대로 개선 | `src/game/ai/*`, `src/game/ui/setup-model.ts`, `src/game/i18n/strings/setup.ts` (`71e39b4`, `796178e`) |
| **음향·BGM 시스템** | 원안 스펙에 없음 | 효과음 5종(배치·코드 완성·공개·종료 등), BGM/효과음 독립 음량·음소거 팝오버, **Google Flow 제작 기본 BGM 7곡**(96 kbps MP3 번들) 자동 탐색·선택, IndexedDB(`qroker.user-bgm`, 30 MB 상한) 기반 사용자 BGM 업로드·삭제 및 제한 환경(`file://` 등) 메모리 세션 자동 폴백 | **승인된 확장** — 오프라인·무네트워크 경계(`src/game/boundaries.test.ts`)를 유지하면서 몰입감과 커스터마이징 지원 | `src/game/ui/game-audio.ts`, `src/game/ui/bgm-catalog.ts`, `src/game/ui/audio/bgm/`, `src/game/ui/user-bgm-store.ts`, `src/game/ui/audio-settings.ts`, `src/game/ui/components/audio-controls.ts` (`c307d01`, `73e4e32`, `54f46f7`) |
| **오프라인 실행 방식** | `qroker-playable-game` Task 25: Service Worker + PWA (`sw.js`, `manifest.webmanifest`) | 단일 오프라인 HTML 번들(`dist/QRoker.html`, `npm run build:standalone`) 제공 | **현재 기본 전략 채택** — 정적 웹 호스팅 기반 모바일 설치가 필요해질 경우 Task 25(PWA/SW)와 공존 추가 가능 | `scripts/build-standalone.mjs` |
| **테이블과 결과 화면** | 기본 웹 UI와 최종 점수표 | 실시간 점수판에서 현재 차례를 강조하고 본인 자리에는 `You` 표시. 데스크톱에서 점수판과 예측 양식이 같은 위치와 크기를 공유. 종료 화면에서 최종 순위, 라운드별 점수, 공개 기록을 확인 | **승인된 확장** — 게임 중 순위와 차례를 확인하고 예측 화면 전환 시 레이아웃 유지 | `src/game/ui/screens/game.ts`, `table.css` (`7321b1e`, `6924062`, `7193a6e`) |
| **턴 타이머** | `qroker-game` 요구사항 7의 세 번째 기준에서 AI가 3초 이내 결정·실행 | 인간의 배치·예측 제한은 각각 1~1000초의 정수 또는 무제한. 기본 배치 20초, 예측 10초. 시간 초과 시 무작위 합법 배치 또는 조합마다 4~52 중 무작위 예측. AI는 각 제한의 20%를 기다린 뒤 결정하고, 무제한인 단계에서는 배치 3초·예측 0.6초 대기 | **승인된 시간 정책** — 기본 배치의 대기 시간이 4초이므로 스펙의 3초 실행 문구와 차이가 있음. AI 결정 시간 측정은 전략 실행 시간만 집계 | `src/game/ui/controller.ts`, `setup-model.ts` (`7193a6e`, `008434e`), [AI 측정](ai-decision-time.md) |
| **첫 예측 안내** | 기본 예측 화면 | 첫 예측에서 2×2 네 카드의 합과 A·J·Q·K 값을 설명. 입력 중에도 닫거나 7초 후 자동으로 사라짐. 저장이 가능하면 같은 브라우저에서 다시 표시하지 않음 | **승인된 확장** — 저장을 사용할 수 없으면 열린 앱에서 한 번 표시 | `src/game/ui/screens/guess-entry.ts`, `app.ts` (`7193a6e`) |
| **매치 규칙 설정** | `qroker-playable-game` OQ-16 / `qroker-game` 3.2·3.15: 손패 3장·종료 조합 5개는 고정 규칙, 플레이 순서는 `P0`~`P3`, 점수표는 설정값 주입(화면 편집 없음) | 설정 화면의 **상세 설정**에서 첫 손패 `1~10`(기본 `3`), 종료 조합 수 `1~48`(기본 `5`), 점수표와 손패 소진 보너스를 새 게임마다 변경. 플레이 순서는 별도 **Play order** 패널에서 지정하거나 무작위로 정함. 기본값의 규칙은 원안과 같고 `RULES_VERSION = 4` 유지. 이전 저장에 항목이 없으면 기본값을 사용하며, 이미 저장된 11·12장 게임도 이어할 수 있음. Android 점수 기록 앱은 오차별 점수만 편집하며 손패 소진 보너스는 기록하지 않음 | **승인된 확장** (`v0.3.0` 이후) — `.kiro` 스펙의 "고정 규칙" 서술은 제출 시점 원안으로 남김 | `src/game/core/types.ts`, `src/game/core/rules.ts`, `src/game/ui/screens/setup.ts`, `src/game/persistence/save-format.ts` (`b6166f5`) |
| **실물 카드 컴패니언** | `qroker-game` Req 9 / `qroker-optical-v2`: 웹 워커·V2 게이트 이후 통합 계획 | 별도 네이티브 Android 점수 기록 앱(`0.2.32` 공개) | **별도 트랙 유지** — 실물 카드 시연·점수 기록용 독립 컴패니언으로 운용 | `prototypes/android-offline-companion/README.md` |

---

## 3. 구현 완료되었으나 `.kiro/` 체크박스가 미체크인 항목

`.kiro/**` 읽기 전용 보존 원칙에 따라 아래 완료 항목의 증빙을 이 문서에 기록합니다.

### `qroker-playable-game` Task 23 (`EXPERT` AI)

| 작업 | 구현 및 증빙 | 상태 (2026-12-01) |
| :-- | :-- | :-- |
| `23.1` 추론 모델과 `EXPERT` 전략 | `ai/unseen.ts`, `ai/bayesian.ts`, `ai/bayesian.test.ts` (구현: Antigravity) | Kiro가 검증해 체크 |
| `23.2` 매개변수와 순위 기록 | `ai/params.ts` | **미완료** — `ADVANCED`가 매개변수를 받지 않고, 등급 조합별 200게임 승률 테스트와 결과표가 없음 |
| `23.3` `EXPERT` 검증 테스트 | 비교 테스트(Antigravity), 결정 시간 기록 테스트와 [측정 기록](ai-decision-time.md) 추가(Claude Code) | Kiro가 검증해 체크 (`0df8f99`) |
| `23.4` 설정 화면 제공 | `ui/screens/setup.ts`, `ui/smoke-expert.test.ts` (구현: Antigravity) | Kiro가 검증해 체크 |

- **관련 커밋**: `71e39b4`, `796178e`
- **증거 종류**: 자동화·합성(`node`, `happy-dom`). 실제 브라우저·실기기 수동 확인은 이 항목에 없음.

### `qroker-playable-game` Task 24.3 (접근성 테스트)

- **구현 (Claude Code, 2026-12-01)**: `ui/styles/tokens.test.ts` (토큰 색 대비: 글자 4.5:1, 표식·경계 3:1), `ui/a11y-keyboard.test.ts` (설정 화면 순서, 방향키, Enter 배치 확정, Escape로 닫기, 키보드만으로 한 게임, 영어·한국어 화면의 접근성 이름). 테스트 도우미 `ui/testing/mount.ts`에 `audio` 선택 항목을 추가함. 게임 코드는 변경하지 않음.
- **상태**: Kiro가 검증해 체크 (`0df8f99`). 상위 항목 24는 `24.1`, `24.2`, `24.4`가 남아 미체크.
- **한계**: 색 대비는 `tokens.css`에 선언한 값만 측정하며 다른 스타일 파일에 직접 적은 색은 포함하지 않음. 키보드·이름 검사는 `happy-dom` 결과이며 Tab 이동과 버튼의 Enter 동작은 흉내 낸 것임. 화면 낭독기와 실기기는 확인하지 않음.

---

## 4. 미구현 스펙 항목 및 트랙별 관리 계획

### A. 웹 게임 트랙 (`qroker-playable-game` P2 / P3)

1. **1순위 (권장) — Task 24 (폴리싱 · 접근성 · 반응형)**
   - `24.1` **Schematic Code View**: 코드 공개 시 4장 모서리 결합 구조를 보여주는 도식 SVG (`core/schematic.ts`, `ui/components/code-overlay.ts`)
   - `24.2` **토스트 · 모션 · 모바일 보드 확대 토글**: `toast.ts`, `motion.css`, 48 px 보드 줌
   - `24.4` **반응형 자동 테스트 및 체크리스트**: `responsive.test.ts`, `docs/responsive-checklist.md` (`24.3` 접근성 테스트는 위 3절 참고)
2. **2순위 (선택) — Task 27 (Simulation Runner CLI & 점수표 확정)**
   - `sim/runner.ts`, `scripts/simulate.ts`, `docs/simulation-plan.md`
   - 현재 점수표(`[10, 5, 4, 3, 2, 1]`, 손패 소진 보너스 `5`)는 코드상 `provisional: true` 상태이며, 대량 시뮬레이션으로 재조정하거나 현행 값으로 확정할지 결정 필요.
3. **3순위 (배포 방식에 따라 선택) — Task 25 (Service Worker & PWA)**
   - `manifest.webmanifest`, `sw.js`, `scripts/build-sw.ts`, `pwa-register.ts`, `strings/pwa.ts`, `docs/offline-checklist.md`
   - 정적 웹 호스팅에서 모바일 홈 화면 설치·오프라인 캐시 갱신이 필요할 때 구현 (`dist/QRoker.html`과 공존 가능).

### B. 실물 / 광학 트랙 (`qroker-game`, `qroker-optical-v2`) — 웹 게임 브랜치와 분리

- **`qroker-game` (Optical V1 잔여 8개 항목)**:
  - `7.3 ~ 7.4` 열화 결정성·오인식 카운트 테스트
  - `8.1 ~ 8.4` V1 인쇄 시트 스크립트(`scripts/render-print-sheet.ts`), 실물 카메라 프로토콜(`docs/optical/physical-test-protocol.md`) 및 실물 검증
- **`qroker-optical-v2` (계획 초안, 0/62)**:
  - 스펙 자체가 `PLANNING DRAFT` 상태이며, V2-M1~M3 연구 기록은 별도 브랜치(`codex/issue-16-v2-m1~m3`)에서 관리 중.
  - 웹 게임 기능 브랜치(`feat/ai-three-tiers`)와 섞지 않고 별도 광학 마일스톤에서 진행.
