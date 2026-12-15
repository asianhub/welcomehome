# 서버 기반 웹앱 구조

최신 실행·역할·데이터베이스·배포 안내는 README.md와 LIVE-DEMO.md를 참고하세요.

- 화면: public/v2-app.js → public/store.js → /api/state, /api/action
- 서버: app/api/[...path]/route.ts → server/api.mjs → D1(DB)
- 인증: Sites의 검증된 ChatGPT 사용자 헤더. 비밀번호와 역할을 브라우저에서 신뢰하지 않습니다.
- 모델: profiles, slots, bookings, notifications, materials, settings, seeded_dates, referrals, benefits
- 예약: requested → confirmed → completed 또는 cancelled. 슬롯별 활성 예약 고유 인덱스와 일정 중복 트리거 적용.
- 화상회의: 강사·운영자가 Google Meet에서 만든 링크를 예약에 저장. 확정된 수업의 학습자만 참여 링크를 확인.
- 실제 저장: 프로필·예약·강사 일정·자료·앱 내 알림·추천인 등록. AI는 샘플, 결제·자동 회의 생성·이메일 발송 미연결.
- 테스트: node --test tests/live-api.test.mjs. 이전 node tests/flow-test.mjs 진입점도 이 검사를 실행합니다.
