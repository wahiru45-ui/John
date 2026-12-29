# 맛있는밥집 쌍촌본점 · 가게 프로그램 모음

사장님이 직접 만든 주문 시스템이에요. 이 글은 "어느 파일이 어느 화면인지" 찾아보는 지도예요.

- 화면 주소: `https://wahiru45-ui.github.io/John/파일이름`
- 주문·손님 자료가 저장되는 곳: 파이어베이스 `house-order-a689f`
- 이 저장소의 `main` 에 올리면 1~2분 뒤 화면에 그대로 반영돼요.

## 손님이 쓰는 화면

| 파일 | 무엇인지 |
| --- | --- |
| `order.html` | 배달·포장 주문 앱 (플레이스토어 "맛있는밥집 쌍촌본점") |
| `dosirak.html` | 정기도시락 신청 앱 |
| `danche.html` | 단체도시락 주문 앱 |
| `wait.html` | 매장 대기 순번·미리 주문 |
| `home.html` | 가게 홈페이지 |
| `qr-order.html` | 큐알을 찍으면 처음 열리는 안내 화면 |
| `gwangju-jeonggi-dosirak.html`, `gwangju-danche-dosirak.html` | 검색에 나오게 하는 소개 글 |
| `policy.html` | 이용약관·환불·개인정보 |
| `freerider.html` | 외부 배달기사가 주문마다 받는 화면 |

## 가게에서 쓰는 화면 (로그인 필요)

| 파일 | 무엇인지 |
| --- | --- |
| `staff.html` | 가게 앱 첫 메뉴 |
| `orders.html` | 배달·포장 접수, 가게 설정, 리뷰 답글 |
| `call.html` | 전화 주문 넣기 (말로 주문 포함) |
| `board.html`, `index.html` | 홀 주문, 주방 화면 |
| `dosirak-admin.html` | 정기도시락 관리 |
| `danche-admin.html` | 단체도시락 관리 |
| `relay.html` | 주방 포스기 주문지 공유·출력 |
| `poscheck.html` | 포스 연결 확인 (어느 포스가 끊겼는지, 확인 순서 안내) |
| `banner.html` | 1번 포스 구석 주문 알림 |
| `fish.html` | 생선구이 현황 |
| `wait-admin.html` | 대기 관리 |
| `customers.html` | 손님 관리·적립금 |
| `stock.html`, `visits.html` | 수요 예측, 접속 기록 |
| `slip.html` | 그림 파일 출력 |
| `freerider-admin.html`, `deliverider.html` | 외부 배달기사 관리, 가게 배달기사 화면 |

## 여러 화면이 같이 쓰는 파일

| 파일 | 무엇인지 |
| --- | --- |
| `alarm.js` | 가게 폰의 새 주문 알림(소리·띠) |
| `voice-listen.js` | 말로 넣기의 "정해진 시간 듣기" |
| `dsr-voice.js` | 정기도시락 말을 날짜·식사·개수로 바꾸기 |
| `backclose.js` | 뒤로가기를 누르면 가게 메뉴로 |
| `install.js` | 앱 설치 안내 |
| `biz.js` | 화면 아래 사업자 정보 |
| `firestore.rules` | 누가 무엇을 읽고 쓸 수 있는지 정한 보안 규칙 |
| `toss-worker.js` | 결제 확인 서버 (클라우드플레어에 따로 올려 둠. 비밀 열쇠는 여기 없음) |

## 폴더

| 폴더 | 무엇인지 |
| --- | --- |
| `android/` | 안드로이드 앱(손님 주문·정기도시락·단체도시락·가게·기사) |
| `windows/`, `winrelay/`, `winbanner/`, `wincommon/` | 포스기용 윈도우 프로그램 |
| `playstore/`, `store/`, `app-flyer/`, `danche-promo/` | 스토어 등록 그림, 전단지 |
| `shorts/`, `blog-queue/`, `youtube-live/` | 홍보 영상·글 (주문 앱과 상관없음) |
| `banner/` | 배달앱 첫 화면 배너에 나오는 장면 목록(`list.json`)과 배너용 영상 |
| `tools/` | 건강 검사 |

## 자동으로 돌아가는 일 (`.github/workflows/`)

| 이름 | 언제 | 하는 일 |
| --- | --- | --- |
| 건강 검사 | 올릴 때마다 | 문법·끊어진 연결·번호·비밀 값 확인 |
| Firebase 규칙 자동 적용 | `firestore.rules` 가 바뀌면 | 보안 규칙 적용 |
| 안드로이드 앱 만들기 | `android/` 가 바뀌면 | 설치 파일을 새로 만들어 `android` 꼬리표에 올림 |
| 주방공유·배너 프로그램 만들기 | 윈도우 폴더가 바뀌면 | 포스기 프로그램 새로 만들기 |
| 45일 지난 배달앱 주문지 지우기 | 매일 새벽 | 오래된 배달앱 주문지 정리 |
| 한 달 넘은 홍보 영상 빼기 | 매달 2일 새벽 | `shorts/` 에서 이름의 날짜가 31일 넘은 영상만 지움 |
| 앱 서명 열쇠 보관 기한 늘리기 | 사흘마다 | 앱 서명 열쇠가 사라지지 않게 유지 |

## 배달앱 배너 바꾸는 법

`order.html` 머리 바로 아래 검은 띠예요. 글자 장면과 가게 광고 영상이 차례로 나오고, 누를 수 없어요.

1. 새 영상·그림을 배너용으로 만들어 `banner/` 에 넣어요. 높이 192, 움직이는 그림(`.webp`), 3초쯤, 400KB 아래.
   - 예: `ffmpeg -ss 0 -t 3 -i 원본.mp4 -vf "crop=...,scale=-2:192,fps=10" -loop 0 -c:v libwebp_anim -q:v 48 banner/이름.webp`
2. `banner/list.json` 의 `items` 에 장면을 넣거나 빼요 (20개까지). `kind` 는 `text`(글자), `video`(왼쪽 영상 + 오른쪽 글), `wide`(영상이 배너 가득, 문자 대화처럼 글이 영상 안에 있을 때). 글자 장면은 제목 17자·아랫줄 26자까지, 영상 장면은 제목 16자·아랫줄 20자까지.
3. 올리면 1시간 안에 손님 폰에 반영돼요. (목록이 비면 배너가 사라져요)

## 고칠 때 지키는 것

1. 올리기 전에 `python3 tools/check.py` 를 돌려 "문제 없음" 을 확인해요.
2. 같이 쓰는 `.js` 를 고치면, 그 파일을 부르는 모든 화면의 `?v=숫자` 를 하나 올려요. (안 올리면 손님 폰이 옛 파일을 계속 써요)
3. 돈 계산(할인·배달비·적립금)을 고치면 `order.html`, `call.html`, `orders.html` 세 곳이 서로 맞는지 같이 봐요.
4. 앱 속 기능(`android/`)을 바꾸면 가게 앱은 새로 깔아야 하니 `staff.html` 의 `APP_NEED` 숫자를 새 버전으로 올려요.
5. 비밀 열쇠(토스 비밀 열쇠, 은행 열쇠, 서비스 계정 열쇠)는 절대 이 저장소에 넣지 않아요.
6. 화면은 부탁받은 곳만 바꿔요.
