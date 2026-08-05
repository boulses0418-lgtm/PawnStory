# 전당포 이야기

HTML, CSS, vanilla JavaScript로 만든 웹용 프롤로그·튜토리얼 데모입니다.

## 웹 실행

Node.js가 설치된 환경에서 다음 명령으로 실행합니다.

```powershell
npm start
```

브라우저에서 `http://localhost:4173`을 열면 됩니다. 정적 호스팅에는 저장소의 HTML, CSS, JavaScript와 `assets`, `data` 폴더를 그대로 배포할 수 있습니다.

## 조작

- 대사 출력 중 클릭: 현재 문장 즉시 완성
- 문장 완성 후 클릭: 다음 대사
- 등장한 반지 클릭: 조사 화면
- 반지 조사 화면에서 외형, 각인, 가치 순서로 조사
- 담보 수락, 거절 또는 출처 확인 요청 중 하나를 선택
- 첫 거래 후 공과금 고지서를 확인하면 `DAY 1` 화면 표시

## 이미지 경로

- `assets/backgrounds/shop.png`
- `assets/characters/mother/idle.png`
- `assets/characters/mother/anxious.png`
- `assets/characters/mother/surprised.png`
- `assets/characters/mother/desperate.png`
- `assets/items/ring/front.png`

이미지가 없어도 세피아 플레이스홀더가 자동 표시됩니다. `assets/ui`와 `assets/audio`는 확장용 빈 폴더입니다.
