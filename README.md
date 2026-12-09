# nego_table

개인방송용 협상 테이블 (Electron)

## 실행
npm install
npm start

## 폴더 구조
- main.js            : 창 생성, 데이터 파일 읽기, 이미지 저장
- preload.js         : 화면에서 쓸 기능(loadData, saveCapture, openCaptureFolder) 연결
- renderer/          : 화면 (index.html, style.css, app.js)
- data/config.json   : 위/아래 이름 기본값, 저장 폴더
- data/menu.json     : + 팝업의 아코디언 목록 (이름 ↔ 파일 연결)
- data/judge.json    : '심판' 하위 항목
- data/loa.json      : '로아' 하위 항목
- captures/          : 저장된 이미지 (이름_YYYY-MM-DD.png)

## 항목 추가/수정
상단 메뉴 [항목 변경] 에서 카테고리/항목을 추가·수정·삭제·순서변경 후 [저장].
(새 카테고리는 data/cat_1.json 같은 파일로 자동 저장됩니다)
data/*.json 을 직접 고쳐도 되고, + 팝업을 열 때마다 다시 읽습니다.

## 아래쪽 이름(이게모람)
exe 로 실행하면 화면에서 수정할 수 없습니다.
바꾸려면 data/config.json 의 bottomName 을 고친 뒤 다시 실행하세요.

## exe(프로그램)로 만들기
npm run dist
→ dist/nego_table.exe 생성 (설치 없이 더블클릭으로 실행)

exe 를 원하는 폴더(예: 바탕화면/nego_table)에 두고 실행하면
처음 실행 때 exe 옆에 data/ 폴더가 생깁니다.
항목 수정은 그 data/judge.json, data/loa.json 에서 하고,
이미지는 exe 옆 captures/ 에 저장됩니다.

## 저장 폴더
상단 메뉴 [저장 폴더 > 저장 폴더 설정...] 에서 원하는 폴더 선택.
선택한 경로는 data/config.json 의 saveDir 에 기록되고,
[저장 폴더 열기] 를 누르면 그 폴더가 열립니다.
[기본 폴더로 되돌리기] 를 누르면 exe 옆 captures 폴더로 돌아갑니다.
지정한 폴더를 쓸 수 없으면(USB 분리 등) 기본 captures 폴더에 저장됩니다.
