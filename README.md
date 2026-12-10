# 한울 비서실 · Hanul AI Office

하루 일을 맡은 네 AI(피클·키링·부이·뮤즈)의 진행 상황과, 남겨 둔 지시를 한 화면에서 보는 정적 대시보드입니다.
GitHub Pages로 열리고, 지시는 이 저장소의 GitHub Issues로 쌓입니다.

- 대시보드: https://hanul0228.github.io/hanul-office/
- 지시 남기기: https://github.com/hanul0228/hanul-office/issues/new

## 화면 구성

| 영역 | 내용 |
| --- | --- |
| 요약 | 진행 중 프로젝트 수, 예약된 발행 수, 진행 중 지시 수 |
| 비서실 4인방 | 피클(담녹색계란말이)·키링(Keyring)·부이(vooy)·뮤즈(Meta Muse)의 담당과 현재 상태 |
| 프로젝트 현황판 | 맛의 기원 · 아마존 KDP · 네이버 블로그 · 월간 근무·정산 |
| 웹 지시 게시판 | GitHub Issues를 읽어 진행 중/완료로 나눠 표시 |

## 파일

```
index.html                  화면
style.css                   스타일(다크/크림, 모바일 우선)
app.js                      status.json + GitHub Issues 로드
data/status.json            현황 데이터(여기만 고치면 화면이 바뀝니다)
manifest.webmanifest        홈 화면 추가(PWA) 설정
icon.svg, apple-touch-icon.png, icon-512.png
.github/ISSUE_TEMPLATE/     지시 양식
```

## 현황 고치기

`data/status.json`의 `updated` 시각과 `team`, `projects` 항목을 고친 뒤 커밋하면 됩니다.

> **⚠️ 고치기 전에 항상 최신 파일을 먼저 받으세요.** 예전에 받아 둔 사본을 통째로 올리면 그 사이 다른 사람이 반영한 수정이 사라집니다. `git pull`(또는 파일을 새로 열기) → 내 항목만 수정 → 커밋 직전 다시 `git pull --rebase` 순서로 해 주세요.

`items` 안에서는 `<b>…</b>`만 강조로 표시됩니다.

```json
{
  "updated": "2026-11-30T21:40:00+09:00",
  "projects": [
    { "emoji": "🎨", "title": "아마존 KDP", "badge": "6권 Live", "items": ["다음 업로드 …"] }
  ]
}
```

## 지시 남기기

1. 대시보드 아래 **새 지시 남기기** 버튼을 누릅니다.
2. 제목과 내용을 적고 **Submit new issue**를 누릅니다.
3. 대시보드의 지시 게시판에 바로 나타납니다. 일이 끝나면 이슈를 닫으면 **완료** 탭으로 옮겨집니다.

## 개인정보

이 저장소는 공개되어 있습니다. 이름·연락처·주소·계좌·급여액·매장명 같은 정보는 올리지 않고,
현황은 "11월 근무 마감 · 정산 확인 대기"처럼 상태만 적습니다. 검색 노출을 막기 위해
`<meta name="robots" content="noindex, nofollow">`와 `robots.txt`를 두었습니다.
