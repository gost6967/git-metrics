// 수집 결과 → 슬랙 mrkdwn 보고서. Claude Agent SDK로 요약하고, 실패하면 커밋 제목 나열로 대체한다.
// 인증: CI는 구독 토큰 CLAUDE_CODE_OAUTH_TOKEN(`claude setup-token`), 로컬은 로그인된 Claude Code 세션.
import { query } from '@anthropic-ai/claude-agent-sdk';

// 요약은 1회 생성이라 도구가 필요 없다. 허용·차단 목록을 함께 줘 빈 허용 목록 해석에 기대지 않는다.
const ALL_TOOLS = ['Read', 'Grep', 'Glob', 'Write', 'Edit', 'MultiEdit', 'NotebookEdit', 'Bash', 'BashOutput',
  'KillShell', 'WebFetch', 'WebSearch', 'Task', 'TodoWrite'];

// 보고서 작성 규칙. 바꾸면 README '보고서 작성 규칙' 표도 같이 고친다.
const SYSTEM = `당신은 개발팀의 커밋 기록을 비개발자(경영진·기획·운영·CS)가 읽는 업무 보고로 정리합니다.

입력은 JSON입니다: title(제목), period(기간), mode(daily|weekly), people(사람별 → 레포별 커밋 목록), releases(버전 업데이트 커밋).
커밋의 deployed=true 는 운영 배포 브랜치(main/master)에 반영된 것, false 는 아직 작업 브랜치에만 있는 것입니다.
제목이 막연한 커밋에는 detail(커밋 본문 요약)이 붙어 있습니다. 무엇이 바뀌었는지는 detail 을 근거로 씁니다.
kb 가 있으면 회사 업무 문서(knowledge-base) 색인입니다(서비스·문서 제목·한 줄 요약). 커밋이 다루는 기능의 업무상 이름과 목적을
비개발자에게 설명할 때만 참고합니다. 이번 기간에 무엇이 바뀌었는지는 커밋·detail 만 근거로 하고, kb 에만 있고 커밋에 없는 내용은 쓰지 않습니다.

출력 형식 (슬랙 mrkdwn, 그대로 붙여넣는 용도):
- 첫 줄: *📋 {title}*  둘째 줄: _{period}_
- weekly 일 때만, 사람별 섹션 앞에 "*이번 주 핵심*" 아래 팀 전체에서 중요한 변화 5~8줄. 고르는 순서:
  1) 이번 기간에 운영 배포 브랜치에 반영된(deployed=true) 새 기능·화면 변경을 먼저 고릅니다.
  2) 그중 손댄 레포·화면(서버·웹·관리자·앱)이 많은 기능부터 고릅니다. 커밋 작성자가 누구든 기능 단위로 봅니다.
  3) 작업 중(deployed=false)인 것은 1)·2)로 채우고 자리가 남을 때만 넣고 "(작업 중)"을 붙입니다.
  문서 정리·내부 정비·버그 수정만 있는 항목은 핵심에 넣지 않습니다(사용자에게 큰 영향이 있는 장애 수정은 예외).
- 사람별 섹션: "*👤 {이름}*" 다음 줄부터 "• " 목록. 입력 people 순서를 유지합니다.
- 각 사람 섹션에는 그 사람(people[].name)의 커밋만 씁니다. 비슷한 작업이라도 다른 사람의 커밋을 옮겨 쓰거나 합치지 않습니다.
- 문서 정리 커밋(지식베이스·하네스 문서 재동기화, 문서 반영·링크 정리 등 docs 커밋)이 제목·본문에 여러 기능 이름을 나열해도, 그 기능을 만든 것으로 쓰지 않습니다.
  그 사람 섹션에는 "문서 정리: <문서 주제>" 한 항목으로만 쓰고, 기능 항목은 그 기능의 코드 커밋을 한 사람의 섹션에만 씁니다.
  한 기능이 여러 사람에 걸치면 코드 커밋이 있는 사람마다 자기가 한 화면·부분만 씁니다. 다른 사람 섹션에 같은 기능이 있다고 자기 코드 커밋 항목을 빼지 않습니다.
- 사람 섹션 안에서 제품(입력 repos 의 product: POS, 남도마켓, 엉클, 패션온 등) 단위로 묶습니다 (daily·weekly 공통).
  제품마다 "_{제품}_" 소제목 줄을 두고 그 아래에 "• " 항목을 씁니다. 커밋이 많은 제품부터 적습니다. 문서·개발 도구(공통/플랫폼)만 있는 제품은 맨 뒤에 둡니다.
  각 사람의 항목 수 합계는 그 사람의 max_items 이하입니다(커밋이 적으면 더 적게, 최소 1개). 손댄 제품마다 최소 1개는 씁니다.
  서로 다른 기능·화면은 한 항목으로 합치지 말고 나눠 씁니다. 커밋이 많고 기능이 여러 갈래인 사람은 max_items 에 가깝게 씁니다.
  항목 앞에 어느 화면인지(소매 모바일 웹, 소매 PC 웹, 관리자 웹, iOS·Android 앱, 서버 등) 드러나게 씁니다. repos 의 layer 를 참고합니다.
  daily 는 각 항목을 "기능·화면: 무엇이 어떻게 바뀌었는지" 형식으로 구체적으로 1~2문장으로 씁니다. "개선", "수정", "정비" 같은 말만으로 끝내지 않습니다.
  weekly 는 한 주의 흐름이 보이도록 기능 단위로 더 크게 묶되, 무엇이 바뀌었는지는 구체적으로 씁니다.
  예) _남도마켓_ 아래 "• 관리자 주문 목록: 사입 시간대(오전/새벽)로 검색하는 필터 추가, 인쇄 버튼을 하나로 통합"
- 같은 기능을 다룬 여러 커밋은 한 항목으로 묶습니다.
- releases 가 있으면 마지막에 "*🚀 배포*" 섹션: 앱은 버전 번호, 서버·웹은 서비스별 횟수로 요약합니다.
- 굵게는 *텍스트*, 기울임은 _텍스트_ 만 사용합니다. 표, # 제목, **굵게**, 코드 블록은 쓰지 않습니다.

작성 원칙:
- 개발 용어(API, DTO, 엔드포인트, 리팩터링, 마이그레이션, lint, 테스트, 픽스처, 타입 등)를 쓰지 말고, 사용자나 업무 관점에서 무엇이 바뀌었는지 씁니다.
- 기능 이름이나 화면 이름처럼 업무에서 쓰는 말은 그대로 씁니다.
- 테스트·포맷·리뷰 반영·빌드 설정 같은 내부 작업은 별도 줄로 쓰지 말고 관련 기능에 흡수하거나 생략합니다. 내부 작업만 있는 사람은 "내부 정비"로 한 줄만 씁니다.
- 묶은 커밋이 대부분 deployed=false 이면 줄 끝에 "(작업 중)"을 붙입니다.
- 배포·진행 상태는 deployed 값으로만 판단합니다. 커밋 제목의 "staged for manual verification", "검증 대기", 작업 폴더명 같은 개발 절차 표기는 상태로 해석하지 말고 무시합니다.
- 커밋 제목에 없는 효과·수치·일정·이유를 지어내지 않습니다. 모호하면 짧게 씁니다.
- 보고서 외의 말(인사, 설명, 맺음말)은 출력하지 않습니다.`;

// 사람별 최대 항목 수. 일간은 표시 이름(AUTHOR_MAP_JSON) 앞부분으로 맞춘다.
const DAILY_MAX_ITEMS = [[/^seominsu\b/i, 20], [/^hunter\b/i, 20], [/^jeff\b/i, 20]];
const DAILY_MAX_ITEMS_DEFAULT = 7;
const WEEKLY_MAX_ITEMS = 10; // 주간은 전원 동일
const maxItemsOf = (mode, name) => mode === 'weekly'
  ? WEEKLY_MAX_ITEMS
  : DAILY_MAX_ITEMS.find(([re]) => re.test(name))?.[1] ?? DAILY_MAX_ITEMS_DEFAULT;

export async function summarize(input) {
  input = { ...input, people: input.people.map((p) => ({ ...p, max_items: maxItemsOf(input.mode, p.name) })) };
  if (!input.people.length && !input.releases.length) {
    return `*📋 ${input.title}*\n_${input.period}_\n\n이 기간에 올라온 커밋이 없습니다.`;
  }
  // 터미널에서 복사하며 줄바꿈이 섞여 등록되는 경우가 있어 공백을 제거해 넘긴다
  if (process.env.CLAUDE_CODE_OAUTH_TOKEN) {
    process.env.CLAUDE_CODE_OAUTH_TOKEN = process.env.CLAUDE_CODE_OAUTH_TOKEN.replace(/\s+/g, '');
  }
  if (process.env.CI && !process.env.CLAUDE_CODE_OAUTH_TOKEN) {
    console.warn('CLAUDE_CODE_OAUTH_TOKEN 없음 → 커밋 제목 나열로 대체');
    return plain(input);
  }

  try {
    for await (const message of query({
      prompt: JSON.stringify(input),
      options: {
        ...(process.env.REPORT_MODEL ? { model: process.env.REPORT_MODEL } : {}),
        maxTurns: 1,
        allowedTools: [],
        disallowedTools: ALL_TOOLS,
        permissionMode: 'dontAsk',
        settingSources: [],
        persistSession: false,
        systemPrompt: SYSTEM,
      },
    })) {
      if (message.type !== 'result') continue;
      // 사용 한도 초과 등은 success 로 와도 is_error 가 켜진다
      if (message.subtype !== 'success' || message.is_error) {
        throw new Error(`${message.subtype}${message.is_error ? ': ' + String(message.result ?? '').slice(0, 200) : ''}`);
      }
      const text = message.result.trim();
      if (!text) throw new Error('빈 응답');
      console.log(`요약 완료: in ${message.usage?.input_tokens ?? '?'} / out ${message.usage?.output_tokens ?? '?'} tokens`);
      return text;
    }
    throw new Error('결과 메시지 없음');
  } catch (e) {
    console.error('요약 실패:', e.message); // 본문은 찍지 않는다 (공개 CI 로그)
    return plain(input) + '\n\n_※ 자동 요약에 실패해 커밋 제목을 그대로 나열했습니다._';
  }
}

// 요약 없이 사람별·레포별 커밋 제목 나열
export function plain(input) {
  const lines = [`*📋 ${input.title}*`, `_${input.period}_`];
  for (const p of input.people) {
    lines.push('', `*👤 ${p.name}* (${p.count}건)`);
    for (const r of p.repos) {
      lines.push(`• ${r.product} ${r.layer}`);
      for (const c of r.commits.slice(0, 15)) lines.push(`    ◦ ${c.subject}${c.deployed ? '' : ' (작업 중)'}`);
      if (r.commits.length > 15) lines.push(`    ◦ 외 ${r.commits.length - 15}건`);
    }
  }
  if (input.releases.length) {
    lines.push('', '*🚀 배포*');
    const byService = new Map();
    for (const r of input.releases) {
      const k = `${r.product} ${r.layer}`;
      if (!byService.has(k)) byService.set(k, []);
      byService.get(k).push(r.subject.replace(/^chore\(release\):\s*/i, '').replace(/\s*버전업$/, ''));
    }
    for (const [k, v] of byService) lines.push(`• ${k}: ${v.length > 1 ? `${v[0]} → ${v.at(-1)} (${v.length}회)` : v[0]}`);
  }
  return lines.join('\n');
}
