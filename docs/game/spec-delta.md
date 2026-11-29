# QRoker 스펙 기준선 및 변경 기록 (Post-Kiroween Spec Delta)

> 최종 갱신 기준 브랜치: `feat/ai-three-tiers` (`54f46f7` 이후)

## 1. 문서 운영 원칙

- `.kiro/specs/` 하위 3개 스펙(`qroker-playable-game`, `qroker-game`, `qroker-optical-v2`)은 **Kiroween 제출 시점의 원안 스펙 스냅샷**으로 읽기 전용 보존합니다.
- 제출 이후의 사양 변경, 기능 확장, `.kiro/`에 체크하지 않은 구현 완료 증빙, 미구현 항목의 우선순위와 의사결정은 이 문서(`docs/game/spec-delta.md`) 및 `docs/` 하위 문서에서 관리합니다.
- 검증 기록은 **자동화·합성(`node`/`happy-dom`) 테스트**와 **실제 브라우저·실기기·인쇄 카드 검증**을 구분해 남깁니다.

---

## 2. 원안 스펙 대비 승인된 변경 및 확장

| 항목 | `.kiro/specs/` 원안 | 현재 구현 (`feat/ai-three-tiers`) | 결정 상태 및 근거 | 주요 파일 / 커밋 |
| :-- | :-- | :-- | :-- | :-- |
| **`BEGINNER` AI 배치** | `qroker-playable-game` Req 11.1 / `design.md`: 모든 합법 배치 중 완전 균등 무작위 선택 | 완성 가능한 코드가 있으면 우선 완성하고, 없을 때만 무작위 배치 | **승인된 변경** — 초급 난이도에서도 명백한 완성 기회를 놓치지 않도록 플레이 감각 개선 | `src/game/ai/random.ts` (`71e39b4`) |
| **AI 3단계 노출 및 라벨** | `BEGINNER` / `ADVANCED` / `EXPERT` (`초급` / `고급` / `전문가`) | 3단계 모두 설정 화면에 노출, 내부 ID 및 UI 라벨을 스펙 원안대로 유지 | **원안 일치** — `BEGINNER` 동작만 위 항목대로 개선 | `src/game/ai/*`, `src/game/ui/setup-model.ts`, `src/game/i18n/strings/setup.ts` (`71e39b4`, `796178e`) |
| **음향·BGM 시스템** | 원안 스펙에 없음 | 효과음 5종(배치·코드 완성·공개·종료 등), BGM/효과음 독립 음량·음소거 팝오버, **Google Flow 제작 기본 BGM 7곡**(96 kbps MP3 번들) 자동 탐색·선택, IndexedDB(`qroker.user-bgm`, 30 MB 상한) 기반 사용자 BGM 업로드·삭제 및 제한 환경(`file://` 등) 메모리 세션 자동 폴백 | **승인된 확장** — 오프라인·무네트워크 경계(`src/game/boundaries.test.ts`)를 유지하면서 몰입감과 커스터마이징 지원 | `src/game/ui/game-audio.ts`, `src/game/ui/bgm-catalog.ts`, `src/game/ui/audio/bgm/`, `src/game/ui/user-bgm-store.ts`, `src/game/ui/audio-settings.ts`, `src/game/ui/components/audio-controls.ts` (`c307d01`, `73e4e32`, `54f46f7`) |
| **오프라인 실행 방식** | `qroker-playable-game` Task 25: Service Worker + PWA (`sw.js`, `manifest.webmanifest`) | 단일 오프라인 HTML 번들(`dist/QRoker.html`, `npm run build:standalone`) 제공 | **현재 기본 전략 채택** — 정적 웹 호스팅 기반 모바일 설치가 필요해질 경우 Task 25(PWA/SW)와 공존 추가 가능 | `scripts/build-standalone.mjs` |
| **테이블 UX 확장** | 기본 웹 UI 중심 | 턴 타이머(배치/예측 초 설정), 전체 화면 토글, 보드 세로/가로 회전, 카드·광대 아트워크, 도움말 패널 | **승인된 확장** — 실전 대국 편의성 및 시각 완성도 개선 | `src/game/ui/screens/game.ts`, `src/game/ui/styles/table.css` 등 |
| **실물 카드 컴패니언** | `qroker-game` Req 9 / `qroker-optical-v2`: 웹 워커·V2 게이트 이후 통합 계획 | 별도 네이티브 Android 점수 기록 앱(`0.2.27`) 선행 구현 | **별도 트랙 유지** — 실물 카드 시연·점수 기록용 독립 컴패니언으로 운용 | `prototypes/android-offline-companion/README.md` |

---

## 3. 구현 완료되었으나 `.kiro/` 체크박스가 미체크인 항목

`.kiro/**` 읽기 전용 보존 원칙에 따라 아래 완료 항목의 증빙을 이 문서에 기록합니다.

### `qroker-playable-game` Task 23 (`23.1` ~ `23.4`, `EXPERT` AI 전체)

- **구현 내용**:
  - `23.1`: 미관찰 카드 추론 모델 (`src/game/ai/unseen.ts`)
  - `23.2`: 베이지안 `EXPERT` AI 정책 및 파라미터 (`src/game/ai/bayesian.ts`, `src/game/ai/params.ts`)
  - `23.3`: 설정 화면 3단계(`Beginner / Advanced / Expert`, `초급 / 고급 / 전문가`) 노출 및 연결 (`src/game/ui/setup-model.ts`, `src/game/ui/screens/setup.ts`, `src/game/i18n/strings/setup.ts`)
  - `23.4`: 단위·스모크 테스트 (`src/game/ai/bayesian.test.ts`, `src/game/ui/smoke-expert.test.ts`)
- **관련 커밋**: `71e39b4`, `796178e`
- **검증 상태**:
  - **자동화 / 합성(`node`, `happy-dom`)**: `npm run typecheck`, `npm run typecheck:game`, `npm run check:codebook`, `bayesian.test.ts`, `smoke-expert.test.ts`, `smoke.test.ts`, `boundaries.test.ts`, `game.test.ts`, `i18n` 스위트 및 `npm run build` / `npm run build:standalone` 통과.
  - **실제 브라우저 / 실기기**: 별도 수동 확인 전(추후 확인 시 이 항목에 기록).

---

## 4. 미구현 스펙 항목 및 트랙별 관리 계획

### A. 웹 게임 트랙 (`qroker-playable-game` P2 / P3)

1. **1순위 (권장) — Task 24 (폴리싱 · 접근성 · 반응형)**
   - `24.1` **Schematic Code View**: 코드 공개 시 4장 모서리 결합 구조를 보여주는 도식 SVG (`core/schematic.ts`, `ui/components/code-overlay.ts`)
   - `24.2` **토스트 · 모션 · 모바일 보드 확대 토글**: `toast.ts`, `motion.css`, 48 px 보드 줌
   - `24.3 ~ 24.4` **접근성 · 반응형 자동 테스트 및 체크리스트**: `tokens.test.ts`, `a11y-keyboard.test.ts`, `responsive.test.ts`, `docs/responsive-checklist.md`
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
