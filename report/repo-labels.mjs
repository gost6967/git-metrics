// 표기 정의는 report/repo-labels.cjs 한 곳에 있다(대시보드 harvest.js 가 CommonJS 로 같이 쓴다).
import { createRequire } from 'node:module';

export const { labelOf } = createRequire(import.meta.url)('./repo-labels.cjs');
