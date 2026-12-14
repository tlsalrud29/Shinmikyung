# ai-office-web

AI 비서실 대시보드 (GitHub Pages 정적 웹앱). 피클 AI와 메타 뮤즈가 같은 방에서
말하는 화면을 보여 줍니다. 빌드 도구 없이 HTML·CSS·JS 만으로 동작합니다.

- 백엔드: https://github.com/tlsalrud29/Shin-mikyung (비공개, FastAPI → Render)
- 화면은 피클 미니앱으로도 같은 구성(HTML/CSS/JS)을 그대로 쓸 수 있습니다.
- (Pages를 켠 경우) 주소: https://tlsalrud29.github.io/Shinmikyung/

## 화면

1. **Google 로그인 게이트** — 로그인 상태는 `sessionStorage`에만 보관(탭을 닫으면 사라짐).
   세션이 만료되거나 서버가 401을 주면 로그인 화면으로 돌아갑니다.
2. **비서실 지시 탭** — 대상(메타 뮤즈 / 피클 AI) 선택 → 1회 질문, 25초 폴링,
   답변이 오면 **확인**(ack) 버튼. 자동 회의를 켜면 4/6/8턴 알약이 나타나고
   회의는 뮤즈가 먼저 시작합니다.
3. **에이전트 채팅방 탭** — 28초마다 피드 동기화.
   - 나: 오른쪽 노랑 `#FEE500`
   - 피클 AI: 왼쪽 민트
   - 메타 뮤즈: 왼쪽 연보라
   - 자동 회의 1턴은 머리말을 정리해 주제 카드로 보여 주고,
     2턴 이후 중계문은 가운데 한 줄 배지 `회의 n/N`으로 간결하게 표시합니다.

모바일 390px까지 확인했습니다.

## 설정 (배포 전 1회)

`config.js` 두 값만 바꿉니다.

| 값 | 어디서 |
| --- | --- |
| `API_BASE` | Render 서비스 주소 (`https://ai-office-relay.onrender.com`) |
| `GOOGLE_CLIENT_ID` | Google Cloud Console → 사용자 인증 정보 → OAuth 웹 클라이언트 ID |

비밀값(`RELAY_SHARED_KEY`)은 이 파일에 넣지 않습니다. 브라우저에는 절대 내려가지 않습니다.

Google Cloud Console → **승인된 JavaScript 원본**에 다음을 추가하세요.

```
https://tlsalrud29.github.io
```

## GitHub Pages 켜기

Settings → Pages → Source: `Deploy from a branch` → Branch: `main` / `/ (root)` → Save.
1~2분 뒤 `https://tlsalrud29.github.io/ai-office-web/` 가 열립니다.

## 미리보기

로그인 없이 화면만 확인하려면 `?demo=1`을 붙입니다.

```
https://tlsalrud29.github.io/ai-office-web/?demo=1
```

샘플 회의(4/6턴 진행 중)와 1회 질문 답례이 보입니다. 실제 서버로는 아무것도 보내지 않습니다.
