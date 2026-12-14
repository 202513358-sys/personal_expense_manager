# personal_expense_manager

수입과 지출을 기록하고 월별 잔액과 남은 예산을 확인하는 개인 지출 관리 웹입니다.

## 구현 범위

- Firebase 이메일·비밀번호 로그인과 로그아웃
- 본인 거래 등록·조회·수정·삭제
- 선택한 월의 수입·지출·잔액 집계
- 월 예산 설정과 남은 예산·초과 금액 표시
- 잘못된 입력, 빈 목록, 저장 실패 안내

## 기술 및 배포 계획

- 화면: React, TypeScript, Vite
- 인증 및 저장: Firebase Authentication, Cloud Firestore
- 빌드·테스트 검증: GitHub Actions
- 최종 프런트엔드 배포: JCloud
