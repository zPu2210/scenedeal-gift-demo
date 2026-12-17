# 씬딜 크레딧 기프트카드 시연 (SceneDeal Credit Gift Card demo)

## 회장님께

이 저장소는 파트너 시연용 화면입니다. 실제 결제와 실제 장부는 없습니다.
시범 카드 600장(261209 묶음)을 이 시연으로 연결하는 방법은 두 가지입니다.

| | 방법 1: 연결만 하기 (추천) | 방법 2: 회장님 사이트에 복사하기 |
|---|---|---|
| 할 일 | shop 저장소에 `r/`와 `t/` 폴더를 추가합니다 (파일 2개) | 이 저장소 전체를 shop 저장소의 `demo/` 폴더에 복사하고 `r/`와 `t/` 폴더를 추가합니다 |
| 주소 | 카드를 찍으면 이 저장소의 시연 화면이 열립니다 | 카드를 찍으면 shop.scenedeal.com/demo/가 열립니다 |
| 수정 | 저희가 고치면 바로 반영됩니다 | 고칠 때마다 다시 복사해야 합니다 |
| 회장님 코드 | 바뀌지 않습니다 | 바뀌지 않습니다 |

두 방법 모두 기존 화면(`#/gift/`, `#/c/`)에는 영향이 없습니다.
시연이 끝나면 추가한 폴더만 지우시면 됩니다.

## For the agent (English)

**What the cards carry.** QR: `https://shop.scenedeal.com/r#<26-character registration code>`.
NFC chip: `https://shop.scenedeal.com/t#<card number>`, e.g. `CG-26-H00-0100-01-000017-0`.
Both paths return 404 on shop.scenedeal.com today. Everything after `#` stays in the browser.
The 26-character pilot codes are not the shop's 64-character `#/c/` codes, so the two never meet.

**Option 1: forward (recommended).** In the repository that serves shop.scenedeal.com, add two files and change nothing else.

`r/index.html`
```html
<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><meta name="referrer" content="no-referrer"><title>SceneDeal</title>
<script>location.replace("https://zpu2210.github.io/scenedeal-gift-demo/r/" + location.hash);</script>
</head><body style="background:#141913"></body></html>
```
`t/index.html`: the same, with `/t/` instead of `/r/`.

**Option 2: host a copy.** Copy every file of this repository except `next/` and `README.md` into `demo/` of the shop repository.
All paths in the demo are relative, so it runs from any folder. Then add `r/index.html` and `t/index.html` as above,
but forward to `/demo/r/` and `/demo/t/`. The demo stores its state in `localStorage` under keys starting with
`scenedeal-gift-demo`; the shop's keys are untouched.

**Check after deploy.**
1. `https://shop.scenedeal.com/r` and `/t` no longer return 404.
2. `https://shop.scenedeal.com/t#CG-26-H00-0100-01-000017-0` opens the card check of a $100 card.
3. `https://shop.scenedeal.com/` looks and works as before.

**What is where.**
| Path | Screen |
|---|---|
| `index.html` | Start: pick a value, "선물 받은 카드" (received) or "내가 산 카드" (bought for oneself) |
| `cold.html` | Presenter version: opens inside the episode, the card unlocks the next one |
| `t/`, `r/` | Entry from a card's chip or QR |
| `flow/` | Card check, scratch, sign-in, TonTV episode, wallet, endings |
| `shop/`, `hq/`, `live.html` | Shop, HQ ledger and presenter screens of the demo |
| `core/pilot-cards.js` | Public card numbers keyed by the first 16 hex digits of SHA-256(code). No codes. |
| `next/` | Preview of the next version: a card in hand is scratched for real and the page camera reads its QR |

This repository holds the built demo only. It is updated by its owner; please send requests rather than pull requests.
