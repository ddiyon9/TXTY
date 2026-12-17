# TXTY BOOK CHECKER 배포 안내 (Render)

## 배포 구성
- Node.js Web Service (`npm install` / `npm start`)
- `/health` 헬스체크
- 영구 디스크 `/var/data` (SQLite DB, 세션 DB, 관리자 업로드 이미지 보존)
- Google Sheets CSV export URL 연결
- HTTPS는 Render가 서비스 URL에 자동 제공

## 배포 전 확인
1. GitHub에 이 프로젝트 전체를 새 비공개 또는 공개 저장소로 올립니다. `.env`, DB, `node_modules`는 올리지 않습니다.
2. Render에서 **New > Blueprint**를 선택하고 GitHub 저장소를 연결한 뒤 `render.yaml`을 적용합니다.
3. Render가 `ADMIN_PASSWORD` 값을 요청하면 12자 이상의 고유한 암호를 입력합니다. `SESSION_SECRET`은 Blueprint가 생성합니다.
4. 생성되는 Web Service가 `Live`가 될 때까지 기다립니다.
5. 서비스 URL의 `/health`가 `{"ok":true}`를 반환하는지 확인합니다.
6. 서비스 URL의 `/`에서 도서 목록을 확인하고 `/admin`에서 관리자 암호로 로그인합니다.

## 비용 / 저장소
`render.yaml`은 SQLite와 관리자 업로드 파일의 영구 보존을 위해 Render 유료 Starter Web Service와 1GB Persistent Disk를 선언합니다. 무료 인스턴스에는 이 영구 디스크 구성이 적용되지 않습니다. 실제 결제 전 Render 대시보드에 표시되는 현재 요금을 확인하고 승인해야 합니다.

## 시트 연동
`SHEET_CSV_URL`은 기존에 제공된 스프레드시트 ID와 첫 번째 시트(gid=0)의 CSV 내보내기 주소를 사용합니다. 시트가 링크가 있는 모든 사용자에게 뷰어로 공유되어 있어야 합니다. 배포 후 `/api/books`에서 도서 데이터가 정상 반환되는지 확인합니다.

## 관리자 보안
- `ADMIN_PASSWORD`는 Render의 Environment 설정에만 입력합니다. 소스 코드나 GitHub에 기록하지 않습니다.
- `SESSION_SECRET`은 Render Blueprint에서 자동 생성합니다.
- `/admin`은 로그인 화면이며, 모든 변경 API는 서버 세션 인증을 거칩니다.


## Free-plan-only deployment

This Blueprint explicitly uses Render's `free` web-service plan and does not provision a persistent disk, database, or any other paid resource. Do not change the plan or add paid resources.

**Free-plan limitations:** the service may spin down after inactivity and the first request after spin-down can be slow. Its filesystem is ephemeral. SQLite admin settings, uploaded banner files, and session data can be lost on restarts or redeploys. The book catalog is reloaded from the configured Google Sheets CSV URL; reader checkmarks remain in each reader's browser local storage.
