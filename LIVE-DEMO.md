# Welcome home 실제 로그인·예약 시연 안내

현재 사이트: https://asianhub-language-culture.sjhwisdom11208.chatgpt.site/#/demo-guide

## 이번 화면 개편

홈은 지도와 첫 안내 화면만 표시하며 하단 콘텐츠·푸터 없이 화면 안에서 메뉴와 버튼으로 이동합니다. 다른 페이지는 필요한 만큼 스크롤할 수 있습니다. 서비스 소개에는 공식 YouTube 영상 3편과 영상별 강사 소개 링크가 있습니다. 공식 영상 강사는 출처가 확인된 소개만 표시하고, 실제 예약 일정이 연결되지 않았음을 안내합니다.

비회원에게 예약 메뉴·달력·시간 선택을 표시하지 않으며, API도 비회원에게 일정 데이터를 반환하지 않습니다. 예약 주소로 직접 들어가면 가입 안내가 나옵니다. 첫 인증 후 이름(필수)과 전화번호(선택)를 저장하면 회화 예약으로 이동합니다. 전화번호는 본인과 운영자만 확인하며 강사나 다른 회원에게 공개하지 않습니다. 전화번호 인증과 SMS는 연결하지 않았습니다. 운영자 MY → 회원에서 이름·이메일·전화번호·역할을 확인합니다. 기존 회원은 다음 로그인 시 회원 정보를 한 번 저장하게 됩니다. 새 컬럼은 0001 마이그레이션으로 추가하며 기존 예약은 유지합니다.

## 무엇이 실제로 저장되나요?

ChatGPT 계정으로 인증한 뒤 이름·선택 전화번호가 포함된 프로필, 역할, 예약, 강사 일정, Meet 링크, 알림, 수업자료와 추천인 코드가 Sites의 공유 D1 데이터베이스에 저장됩니다. 다른 기기에서도 동일한 계정으로 로그인하면 자신의 기록을 확인합니다. 로그인 후 예약 화면에서 선택한 수업만 신청 확인을 위해 해당 브라우저에 잠시 저장합니다. 과거 브라우저 체험 계정·가상 관리자 권한은 서버로 가져오지 않습니다.

로그인은 Sites가 제공하는 ChatGPT 인증입니다. 자체 이메일·휴대폰 인증과 Google 소셜 로그인은 이번 버전에 연결하지 않았습니다. 앱이 비밀번호를 받거나 저장하지 않습니다. 계정 비밀번호 변경·복구는 인증 제공자가 처리합니다.

## 두 기기로 시연하기

1. 운영자는 사이트 소유자와 동일한 ChatGPT 계정으로 로그인합니다. MY에서 운영 화면으로 들어갑니다.
2. 강사는 자신의 ChatGPT 계정으로 먼저 로그인합니다. 운영자가 MY → 회원에서 해당 계정을 확인하고 담당 강사 프로필을 골라 ‘강사 승인’을 누릅니다. 예시 프로필은 실제 강사 이력이 아닙니다. 프로필당 강사 계정 1개를 연결합니다. 간단한 2인 시연에서는 운영자가 강사 대신 확정과 링크 등록을 해도 됩니다.
3. 학습자는 휴대폰 등 다른 기기에서 자신의 계정으로 로그인하고 이름·전화번호(선택)를 저장합니다. 언어 → 수업 유형 → 강사 → 날짜·시간 → 신청 확인 순서로 신청합니다. 결제는 없습니다.
4. 강사 또는 운영자는 신청을 확인하고 ‘참여 링크·자료 관리’로 들어갑니다.
5. Google Meet에서 ‘새 회의 → 나중에 진행할 회의 만들기’를 선택하고 링크를 복사합니다. 웹앱의 링크 입력란에 붙여 넣어 저장한 뒤 예약을 확정합니다.
6. 학습자의 ‘내 수업’에 확정 상태와 ‘온라인 수업 참여’ 버튼이 표시됩니다. 강사도 동일한 링크로 입장합니다. 회의를 만든 강사가 먼저 들어가 학습자의 참여 요청을 승인해 주세요. Meet의 계정·조직 정책에 따라 참여 조건이 달라질 수 있습니다.
7. Book Talk에서는 동화책을 별도 탭으로 열고 Meet의 화면 공유로 함께 읽습니다. 샘플 수업안을 검토해 확정하면 해당 학습자에게 수업자료가 공개됩니다.

대시보드는 약 12초마다 변경을 확인합니다. 입력 중에는 입력값을 보존하며 ‘새로고침’ 버튼으로 즉시 갱신할 수 있습니다. 알림은 웹앱 내 알림입니다. 문자·이메일을 발송하지 않습니다.

## 운영자와 권한

서버의 비공개 환경변수 `ADMIN_EMAIL`과 인증된 이메일이 일치하는 계정만 최초 생성 시 운영자가 됩니다. 현재 Site 소유자의 확인된 이메일로 설정했습니다. 비밀 값은 소스나 브라우저에 포함하지 않습니다. 다른 운영자 이메일로 변경할 때는 Sites 환경 설정과 기존 데이터베이스의 역할을 함께 점검해야 합니다. 일반 사용자 화면에서 스스로 강사·운영자 권한을 선택할 수 없습니다.

서버는 매 요청마다 로그인과 역할을 확인합니다. 학습자는 본인의 예약·자료, 강사는 담당 프로필의 예약과 필요한 학습자 이름, 운영자는 운영 기록에 접근합니다. 활성 예약은 슬롯당 1개만 허용하는 고유 인덱스를 사용합니다. 중복 요청과 동시에 들어온 예약도 데이터베이스에서 차단합니다. 강사 일정의 시간 중첩 역시 DB 트리거로 차단합니다. 시간은 한국 시간(KST)으로 표시하고 비교는 UTC로 수행합니다. 취소·변경은 시작 전까지 가능하며 변경 승인 전에는 기존 일정이 유지됩니다.

## 수정·실행·배포

- 화면: `public/v2-app.js`, 디자인: `public/v2-style.css`, `public/reference-style.css`
- 지도: `public/asia-map.svg`, 콘텐츠: `public/data.js`
- 브라우저 통신: `public/store.js`, 서버: `server/api.mjs`
- 데이터 모델: `db/schema.ts`, 변경 이력: `drizzle/`
- 홈 HTML: `app/client-html.ts` → `app/route.ts`, API: `app/api/[...path]/route.ts`

Node 22.13 이상, pnpm 11.25.0을 사용합니다. `pnpm install`, `pnpm dev`로 실행합니다. 로컬 DB에 `drizzle/*.sql`을 순서대로 적용해야 합니다. `pnpm db:generate`로 스키마 변경을 생성하고, 이미 배포한 마이그레이션은 수정하지 않습니다. 로컬 미리보기 인증은 개발 환경에만 적용되며 실제 ChatGPT 로그인의 보안 검증을 대체하지 않습니다. 로컬 운영자 확인은 게시하지 않는 `.dev.vars`에서 개발 로그인 이메일을 `ADMIN_EMAIL`로 지정합니다.

`node --test tests/live-api.test.mjs`는 별도 메모리 DB로 역할·예약 충돌·Meet 링크·공개 자료·변경·취소·추천인 등록을 검사합니다. `pnpm build`로 Worker를 빌드합니다. Sites 소스 워크플로로 패키징 후 동일한 Site에 배포하면 D1 바인딩과 마이그레이션이 적용됩니다. 기존 공개 범위를 유지합니다. 로컬 DB와 게시 DB는 별개이며 테스트 데이터는 게시 DB에 복사하지 않습니다.

## 이번 버전의 범위

Meet 회의는 Google 화면에서 직접 생성합니다. Google Calendar/Meet API 자동 생성, 일정 초대, 이메일·문자 알림은 연결하지 않았습니다. 강사 소개와 그림책은 예시이며 AI는 명시된 샘플 수업안입니다. 추천인 코드는 검증·등록하지만 무료 수업 지급은 정책 확정 전까지 대기합니다. 결제·정산 기능은 없습니다. 실제 서비스 공개 운영 전에는 개인정보 처리방침, 운영 절차와 실제 강사·그림책 권리를 확인해야 합니다.


## Lesson email reminders (prepared, not enabled)
The authenticated POST /api/tasks/lesson-reminders task sends separate transactional reminders to the learner and currently linked teacher for confirmed lessons starting within 30 minutes. It does not depend on an open browser. It requires company-approved Resend credentials and verified sender domain. Configure secret RESEND_API_KEY, LESSON_MAIL_FROM, LESSON_REMINDER_TOKEN (random, at least 32 characters), and HTTPS LESSON_SITE_URL using Sites runtime settings. Do not put values in this repository. Connect an unattended scheduler to POST the endpoint every minute with Authorization: Bearer <LESSON_REMINDER_TOKEN>. Never put that token in browser code or public schedule prompts. No scheduler or sending account has been activated.
Before activation, verify a company-approved test lesson delivers to both accounts while the website is closed; cancellation and rescheduling suppress old reminders. Settings store per-recipient job claims and sent receipts; provider idempotency prevents duplicate delivery during retries. A failed/unknown request retries after a two-minute lease using its original payload. A successful API response confirms provider acceptance, not inbox delivery.
Provider reference: https://resend.com/docs/api-reference/emails/send-email and https://resend.com/docs/dashboard/emails/idempotency-keys
