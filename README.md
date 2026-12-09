# nego_table

개인방송용 협상 테이블. 스트리머(exe 창)와 시청자 1명(브라우저)이 실시간으로 각자 칸을 수정합니다.

## ⬇ 다운로드

### [nego_table.exe 받기 (최신 버전)](../../releases/latest/download/nego_table.exe)

설치 없이 더블클릭으로 실행 · Windows 10/11 64비트 · [전체 버전 목록](../../releases)

> 처음 실행할 때 "Windows의 PC 보호" 창이 뜨면 **추가 정보 → 실행** 을 누르세요.
> exe 를 폴더 하나에 넣고 실행하면 그 옆에 `data/`(설정·항목) 와 `captures/`(저장 이미지) 폴더가 생깁니다.
> **시청자는 exe 가 필요 없습니다** — 스트리머가 보내준 링크로 브라우저에서 들어오면 됩니다.

- 스트리머 = 아래 칸(이게모람), 시청자 = 위 칸(치지직 닉네임)
- 각자 자기 칸만 추가/삭제/개수 변경 가능, 상대 칸은 보기만
- 체크한 뒤 누구든 항목을 바꾸면 양쪽 체크가 자동으로 풀림
- 두 체크가 모두 초록이 되면 스트리머 창에 확정 팝업 → 확정 시 이미지 저장, 테이블 잠금

## 방송 중 사용 순서
1. nego_table.exe 실행
2. 메뉴 [시청자 초대] → 링크 복사, 코드 복사 (코드는 기본으로 가려져 있음)
3. 링크와 코드를 시청자에게 귓속말 등으로 따로 전달 (방송 화면에 코드 노출 주의)
4. 시청자: 링크 접속 → 코드 입력 → 치지직 로그인 → 위 칸 이름이 치지직 닉네임으로 자동 설정
5. 협상이 끝나면 메뉴 [협상 > 새 협상 시작] → 테이블 비움 + 링크/코드 새로 발급 (이전 링크 무효)

- [협상 > 시청자 내보내기]: 시청자를 내보내고 링크/코드를 새로 발급
- 입장 코드가 20번 틀리면 링크/코드가 자동으로 새로 발급됨
- 이미 다른 시청자가 들어와 있으면 같은 링크로 다른 사람은 못 들어옴

## 처음 한 번 설정 (data/config.json)
메뉴 [연결 설정 > 설정 파일 열기] 로 열고, 저장 후 [연결 설정 > 설정 다시 불러오기].

### 1) ngrok (외부에서 접속할 주소)
설정 전에는 이 PC에서만 접속됩니다.
1. https://ngrok.com 무료 가입
2. 대시보드에서 Authtoken 복사 → config.json 의 ngrok.authtoken
3. 대시보드의 무료 고정 주소(예: abc-def.ngrok-free.dev) → ngrok.domain (https:// 없이)

무료 요금제는 시청자가 처음 접속할 때 ngrok 안내 페이지가 한 번 나옵니다. [Visit Site] 누르면 됩니다.

### 2) 치지직 로그인
설정 전에는 '테스트 로그인'(닉네임 직접 입력)으로 동작합니다.
1. 치지직 개발자 센터(https://developers.chzzk.naver.com)에서 애플리케이션 등록
2. 권한(scope): 유저 정보 조회
3. 로그인 리디렉션 URL: https://(ngrok 고정 주소)/auth/callback
   예) https://abc-def.ngrok-free.dev/auth/callback
4. 발급된 Client ID / Client Secret → config.json 의 chzzk.clientId / chzzk.clientSecret

Client Secret 은 남에게 보여주지 마세요 (config.json 을 방송에 띄우지 않기).

## 그 밖의 메뉴
- [항목 변경]: 카테고리/항목 추가·수정·삭제·순서 변경
- [저장 폴더]: 저장 폴더 설정 / 열기 / 기본 폴더로 되돌리기
- 아래 칸 이름은 config.json 의 bottomName

## 개발
```
npm install
npm start          # 실행
npm run dist       # dist/nego_table.exe 생성
```

## 폴더 구조
```
main.js       exe 창, 메뉴, 내장 서버/ngrok 시작, 데이터 파일, 이미지 저장
server.js     내장 서버 (입장/로그인, 실시간 동기화, 권한)
preload.js    스트리머 창 전용 기능 연결
renderer/     화면 (스트리머 창과 시청자 브라우저가 같이 씀)
data/         config.json, menu.json, 카테고리별 항목 파일
captures/     저장된 이미지
```

## 새 버전 배포
1. `data/config.json` 의 치지직/ngrok 키가 빈칸인지 확인 (exe 안에 그대로 들어감)
2. `package.json` 의 version 올리고 `npm run dist`
3. GitHub Releases 에 `dist/nego_table.exe` 첨부 → 파일 이름은 꼭 **nego_table.exe** 그대로
   (위 다운로드 링크가 이 이름을 기준으로 최신 릴리스를 찾습니다)
