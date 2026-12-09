# 크리스마스 어드벤트 캘린더 — Cloudflare Pages 버전

## 구성
- `public/index.html`: 기존 화면 및 게임 (API 주소만 Cloudflare용으로 변경)
- `functions/api/profile.js`: 회원가입, 로그인, 진행 상황 저장, 로그아웃
- `functions/api/tree.js`: 모두가 함께 꾸미는 크리스마스 트리
- `functions/_lib/auth.js`: 세션 및 PBKDF2 비밀번호 해시
- `migrations/0001_init.sql`: D1 테이블 생성 스키마
- `wrangler.toml`: Cloudflare Pages / D1 설정

## Cloudflare 게시 순서
1. ZIP을 풀고 GitHub 저장소 루트에 파일과 폴더를 모두 업로드합니다.
2. Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git에서 저장소를 연결합니다.
3. Framework preset은 `None`, Build command는 비워두고 Build output directory는 `public`으로 지정합니다.
4. Cloudflare Dashboard → Storage & databases → D1 SQL database → Create database에서 `advent-calendar-db`를 만듭니다.
5. D1의 SQL 콘솔에서 `migrations/0001_init.sql` 내용을 실행합니다.
6. Pages 프로젝트 → Settings → Functions → D1 database bindings에서 Variable name을 `DB`, Database를 방금 만든 DB로 지정합니다.
7. `wrangler.toml`의 `database_id`에 D1의 실제 ID를 넣고 GitHub에 반영합니다. (대시보드에서 D1 바인딩을 설정했다면 실제 배포 환경 바인딩도 반드시 `DB`인지 확인하세요.)
8. 다시 배포합니다.

## 참고
- 기존 Netlify 데이터는 이전하지 않습니다. 새 D1은 빈 데이터베이스로 시작합니다.
- 기존 HTML의 디자인과 게임 로직은 유지하고 API 경로만 변경했습니다.
- 비밀번호는 Cloudflare Web Crypto API의 PBKDF2-SHA-256으로 해시합니다.
- D1 바인딩 이름은 반드시 `DB`여야 합니다.
- 배포 후 회원가입/로그인/진행상황 저장/공유 트리 추가 및 삭제를 테스트하세요.
