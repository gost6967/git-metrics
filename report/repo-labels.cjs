'use strict';
// harvest.js REPOS 에 없는 조직 레포(실행 때 nd-market 조직에서 자동 발견)의 제품·레이어·카테고리 표기.
// 대시보드(harvest.js)와 업무 보고(report/collect.mjs)가 같은 표를 쓴다.
// 확실한 것만 명시하고, 나머지는 이름 접두로 추정, 그래도 모르면 '기타'에 레포 이름을 붙인다.
// [제품, 레이어, 카테고리] — 카테고리 '문서/공통'·'외부 코드'는 대시보드 기본 선택에서 빠진다.
const EXPLICIT = {
  'bipum':                ['남도마켓', '비품샵', '프론트'],
  'nd-receipt-audit':     ['남도마켓', '영수증 정산 확인', '백엔드'],
  'market-rn':            ['남도마켓', 'RN 앱', '네이티브'],
  'nd-developer-console': ['남도마켓', '개발자 콘솔', '프론트'],
  'nd-welfare-rn':        ['복지몰', 'RN 앱', '네이티브'],
  'nd-pengdi-chatbot':    ['펭디(pengdi)', '챗봇', 'AI'],
  'montemilano':          ['QR랜딩', '몬테밀라노', '프론트'],
  'market-ai-harness':    ['공통/플랫폼', '개발 하네스', '문서/공통'],
  'nd-ai-platform':       ['공통/플랫폼', 'AI 플랫폼', 'AI'],
  'nd-k8s-manifests':     ['공통/플랫폼', '배포 설정', '문서/공통'],
  'nd-design-system':     ['공통/플랫폼', '디자인시스템', '프론트'],
  'nd-image-kit':         ['공통/플랫폼', '이미지 도구', '인프라'],
  'appstore-automation':  ['공통/플랫폼', '앱스토어 자동화', '인프라'],
  'ai-dart':              ['공통/플랫폼', 'AI-DART', 'AI'],
  'nd-corporation-site':  ['회사 사이트', '웹', '프론트'],
  'company-introduction-page': ['회사 사이트', '회사 소개', '프론트'],
  // 우리가 작성하지 않은 외부 코드(참고용으로 들여온 레포).
  'eos8-reference':       ['외부', 'eos8-reference', '외부 코드'],
};
const PREFIX = [
  [/^fo-/, '패션온(fashionon)'],
  [/^uncle-/, '엉클(uncle)'],
  [/^(nd-welfare-|ndmall)/, '복지몰'],
];
// 하네스 문서·배포 매니페스트·문서 레포는 코드 지표를 부풀리지 않게 '문서/공통'으로 둔다.
const DOC_RE = /(-ai-harness|-gitops|-manifests|-docs)$/;

function labelOf(name) {
  if (EXPLICIT[name]) return EXPLICIT[name];
  const cat = DOC_RE.test(name) ? '문서/공통' : '기타';
  for (const [re, product] of PREFIX) if (re.test(name)) return [product, name, cat];
  return ['기타', name, cat];
}

module.exports = { labelOf };
