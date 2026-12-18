# 생산성 리포트 (레포별 개발 활동)

nd-market·패션온 38개 레포의 **2024-09 이후** 개발 활동(커밋/라인/기여자)을 월별로 보여주는 대시보드.
Node 내장 모듈만 사용 — **`npm install` 불필요**.

## 실행

### 1) 거의 실시간 + 외부(LAN) 공개 — 추천
```bash
npm start              # http://localhost:8899, 실행 시 LAN IP도 출력
npm start -- 9000      # 포트 지정 (PORT=9000 npm start 도 가능)
```
- 페이지를 열거나 **🔄 새로고침** 버튼을 누를 때마다 git을 다시 읽어 최신 집계.
- 새로고침(`?fetch=1`)은 등록된 레포를 `git fetch` 후 재집계 → 다른 사람 최신 커밋까지 반영.
- `0.0.0.0` 바인딩이라 **같은 네트워크의 팀원**이 `http://<이 PC IP>:8899`로 접속 가능.
  실행하면 콘솔에 공유용 IP 주소가 찍힘.
- 종료: Ctrl+C.

### 2) 정적 스냅샷 (서버 없이 더블클릭)
```bash
npm run build          # 현재 로컬 상태로 생성
npm run build:fetch    # git fetch 후 최신으로 생성
```
→ `../../repo-report.html` 생성. 그 순간의 스냅샷.

## ⚠️ 공개 범위 / 보안
- `npm start`는 **인증이 없습니다.** 포트에 닿는 사람은 누구나 커밋 통계를 봅니다.
- 출력되는 `192.168.x.x`는 **사설 IP** → 같은 사무실/VPN 안에서만 접속됨. 인터넷 공개 아님.
- macOS 방화벽이 "수신 연결 허용" 팝업을 띄우면 허용.
- **진짜 인터넷 공개**가 필요하면 사설 IP로는 안 되고, 사내 리버스 프록시나 터널(cloudflared/ngrep 등)이 필요 —
  이 경우 최소한 접근 제한(basic auth/IP 허용목록)을 앞단에 두는 걸 권장.

## 구성
- `harvest.js`  — 레포 목록·작성자 통합 규칙·git 집계 (핵심)
- `template.html` — 대시보드 HTML (`__DATA__`, `__GEN__` 치환)
- `server.js` / `build.js` — 서버 / 정적 생성
- `package.json` — npm scripts

## 지표 참고
- **순증 라인(net, 기본값)**: 추가−삭제. 리팩터/삭제가 마이너스, 문서(markdown) 레포가 부풀림 → 왜곡 주의.
- **변경 라인(churn = 추가+삭제)**: "얼마나 손댔나"에 가장 공정.
- **커밋 수**: 활동 빈도, 가장 안정적.
- 라인 지표는 네이티브/nextjs 생성물·lockfile 영향 있음.

## 레포 추가
- **자동(CI)**: 배포·업무 보고 워크플로가 nd-market 조직의 보관되지 않은 레포를 모두 받아 집계한다. `REPOS`에 없는 새 레포는 따로 손대지 않아도 다음 배포부터 대시보드에 나온다. 표기(제품·레이어·카테고리)는 `report/repo-labels.cjs` — 모르는 레포는 `기타`, 이름이 `-ai-harness`·`-gitops`·`-manifests`·`-docs`로 끝나면 `문서/공통`, 외부 코드는 `외부 코드`(둘 다 대시보드 기본 선택에서 빠짐). 집계에서 빼려면 `harvest.js`의 `EXCLUDED_REPOS`에 넣는다.
- **수동(로컬 포함)**: `harvest.js`의 `REPOS` 배열에 `[이름, 상대경로, 브랜치, 제품, 레이어, 카테고리]` 한 줄 추가 → 서버 새로고침이면 반영. 로컬 실행은 `REPOS`만 본다.
작성자 통합/봇은 `EMAIL_MAP` 참조.

## 업무 보고 (슬랙, 일간·주간)
> **2026-10-06~ 예약 실행 중지, 수동 실행만.** GitHub 예약이 2~8시간씩 늦게 시작해 일시 중지했다. 아래 표는 예약을 다시 켰을 때의 동작이다.
> 수동 실행: `gh workflow run report.yml -R gost6967/git-metrics -f mode=daily -f post=true` (주간은 `mode=weekly`)

같은 레포 목록·작성자 통합 규칙으로 팀원 전체의 커밋을 모아 비개발자용 업무 보고를 슬랙에 올린다.
워크플로: `.github/workflows/report.yml`, 코드: `report/`.

| 보고 | 실행 | 집계 기간 (KST) |
|---|---|---|
| 일간 | 평일 17:50 | 직전 근무일 17:50 ~ 당일 17:50 (주말·공휴일 제외) |
| 주간 | 그 주 마지막 근무일 08:00 (보통 금, 금 휴무면 목 …) | 지난주 금 08:00 ~ 당일 08:00 (직전 보고가 목요일이었으면 집계는 그날부터, 표기는 금요일부터) |

- 한국 공휴일(Google 캘린더 '대한민국의 휴일', 대체·임시공휴일 포함)에는 일간을 게시하지 않고 그 커밋은 다음 근무일 보고에 합쳐진다. 주간은 평일 매일 예약돼 있고 그 주 마지막 근무일에만 게시한다(주 전체가 휴무면 다음 주에 합침). 휴일 정보를 못 받으면 주말만 빼고 평소대로 게시한다.
- 일간은 GitHub 예약 실행 지연 때문에 정각에서 10분 앞당겼다. 주간은 08:00 정각(2026-11-20 변경, 전엔 08:50). 집계 경계도 실행 시각과 같아 지연돼도 커밋이 빠지거나 겹치지 않는다.

- 모든 원격 브랜치의 커밋(병합 제외)을 사람별로 묶는다. `main`/`master`에 안 들어간 작업은 "(작업 중)"으로 표시하고, `chore(release)`는 배포 섹션으로 따로 모은다.
- `report/summarize.mjs`가 Claude Agent SDK로 요약한다. 구독 토큰을 쓰므로 토큰 발급자의 구독 사용량(주간 한도)에서 차감되고 추가 요금은 없다. 토큰이 없거나 한도 초과 등으로 실패하면 커밋 제목 나열로 대체한다. 모델을 고정하려면 Actions 변수 `REPORT_MODEL`(예: `opus`)을 둔다.
- 리베이스·늦은 병합으로 같은 커밋이 다시 잡히지 않도록, 보고한 커밋은 `report/state.json`에 기록해 제외한다. 공개 레포라 키(레포·작성자·제목)는 해시만 저장하고, 워크플로가 게시 후 이 파일을 main에 커밋한다. (Actions 캐시는 7일 미사용 시 지워져 2026-11에 유실된 적이 있어 바꿨다.)
- 기록이 유실·오염되면 `-f seed=both`(또는 daily/weekly)로 해당 기간 커밋을 요약·게시 없이 '보고함'으로만 채운다.
- 요약은 knowledge-base 업무 문서 색인(제목+한 줄 요약)을 기본으로 참고해 기능 이름·목적을 업무 용어로 설명한다(`report/kb.mjs`, 끄려면 `-f kb=false`). 변경 사실의 근거는 커밋뿐이다.
- **공개 레포라** 보고서 원문은 커밋하지도 CI 로그에 찍지도 않는다. 슬랙이 유일한 보관처다.

### 미리보기 후 게시
공개 레포라 본문을 로그·아티팩트에 평문으로 남길 수 없어, 미리보기는 암호화해서 남긴다.
1. 미리보기: `gh workflow run report.yml -R gost6967/git-metrics -f mode=weekly -f preview=true` — 게시하지 않는다.
   본문은 `report/preview.pub.pem`(공개키)으로 암호화한 아티팩트 `preview`(3일 보관), 게시 대기분은 Actions 캐시 `work-report-pending-<실행ID>`.
2. 확인: `gh run download <실행ID> -R gost6967/git-metrics -n preview -D /tmp/wr && node report/preview-decrypt.mjs /tmp/wr/preview.enc.json`
   — 개인키 `~/.config/work-report/preview.key.pem`(레포 밖, 서민수 Mac)으로만 열린다. 키를 새로 만들면 공개키 파일도 교체한다.
- 규칙을 바꾼 뒤 이미 보고한 기간으로 결과를 확인하려면 `-f include_reported=true`를 함께 준다(이미 보고한 커밋 포함). 이 미리보기는 게시할 수 없다.
3. 게시: `gh workflow run report.yml -R gost6967/git-metrics -f preview_run=<실행ID>` — 다시 만들지 않고 미리본 본문 그대로 올리고 보고 기록을 남긴다.

### 보고서 작성 규칙
요약 지침의 원본은 `report/summarize.mjs`(`SYSTEM`, `DAILY_MAX_ITEMS`, `WEEKLY_MAX_ITEMS`)다. 규칙을 바꾸면 이 표도 같이 고친다.

| 항목 | 일간 | 주간 |
|---|---|---|
| 묶음 | 사람 → 제품(_POS_, _남도마켓_ …) 소제목 → 항목 | 같음 |
| 인당 최대 항목 | pierre(서민수)·hunter·Jeff 20개, 그 외 7개 | 전원 10개 |
| 항목 서술 | "기능·화면: 무엇이 어떻게 바뀌었는지" 1~2문장, "개선·수정" 같은 말만으로 끝내지 않음 | 기능 단위로 크게 묶되 변경 내용은 구체적으로 |
| 맨 위 | 제목·기간 | 제목·기간 + 이번 주 핵심 5~8줄(운영 반영된 새 기능 → 손댄 레포·화면이 많은 순 → 자리가 남으면 작업 중) |
| 맨 아래 | 배포(앱 버전, 서버·웹 횟수) | 같음 |

공통 규칙
- 커밋이 많은 제품부터, 문서·개발 도구(공통/플랫폼)는 맨 뒤. 손댄 제품마다 최소 1개, 사람당 최소 1개.
- 문서 정리 커밋(지식베이스·하네스 문서 재동기화 등)에 나열된 기능 이름으로 작업자를 정하지 않는다 — 그 사람에게는 "문서 정리" 한 항목만 쓰고, 기능은 코드 커밋을 한 사람의 항목에 쓴다.
- 같은 기능의 여러 커밋은 한 항목으로 묶는다. 테스트·포맷·리뷰 반영 같은 내부 작업은 관련 기능에 흡수하거나 생략한다.
- 개발 용어 대신 사용자·업무 관점으로 쓴다. 커밋에 없는 효과·수치·일정은 지어내지 않는다.
- 배포 여부는 `main`/`master` 반영 여부로만 판단한다. 대부분 미반영이면 "(작업 중)". 커밋 제목의 "staged for manual verification" 같은 절차 표기는 상태로 해석하지 않는다.
- 슬랙 mrkdwn: 굵게 `*`, 기울임 `_`, 목록 `• `. 표·`#`·`**`·코드 블록 금지.

집계 규칙 (`report/collect.mjs`)
- 기간 안의 커밋(모든 원격 브랜치, 병합 커밋 제외) + 기간 안 병합으로 들어온 커밋(커밋 시각이 기간 전이어도 — 늦게 push된 작업).
- 사람 목록에는 개발팀(`harvest.js` `DEV_AUTHORS`: 서민수·hunter·Jeff·호프·장서윤)과 AI-DART 자동 수정만 싣는다. 그 밖의 작성자·봇 커밋은 빠지고, 릴리스 커밋은 배포 섹션에 남는다.
- 이미 보고한 커밋(레포·작성자·제목 기준)은 제외. 새 커밋 없이 이미 보고한 것만 남으면 게시하지 않는다.
- 작성일이 기간 시작보다 일간 7일·주간 14일 넘게 이전인 커밋은 리베이스 잔재로 보고 제외.

추가 시크릿 (기존 `REPOS_TOKEN`·`AUTHOR_MAP_JSON`은 그대로 공유):
- `CLAUDE_CODE_OAUTH_TOKEN`: 요약용 구독 토큰. 터미널에서 `claude setup-token` 실행 → 브라우저 로그인 → 출력되는 `sk-ant-oat01-...` 값. 이 값을 `ANTHROPIC_API_KEY`에 넣으면 401로 실패한다.
- `SLACK_WEBHOOK_URL`: 슬랙 Incoming Webhook. 일간·주간을 다른 채널로 보내려면 `SLACK_WEBHOOK_URL_DAILY`/`_WEEKLY` (있으면 우선)

```bash
npm install
npm run report:daily                                   # 오늘 일간 (화면 출력만, 로그인된 Claude Code 세션으로 요약)
node report/report.mjs --mode weekly --date 2026-10-02 --plain   # 요약 없이 커밋 나열
node report/report.mjs --mode daily --fetch            # 로컬 레포 fetch 후 집계
```
`--post`를 붙여야 슬랙에 게시하고 상태를 갱신한다. 결과는 `report/out/`에 저장된다(gitignore).
수동 실행: Actions → Work report (Slack) → Run workflow (mode·date·post).

## 예약 실행 60일 중지 방지
공개 레포는 60일간 활동이 없으면 예약 워크플로가 자동 중지된다. 이 레포는 커밋을 만들지 않으므로
`.github/workflows/keepalive.yml`이 매월 1일 `deploy.yml`·`report.yml`·자기 자신을 API로 다시 활성화해 타이머를 초기화한다(빈 커밋 없음).
