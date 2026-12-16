---
sources: []
unimplemented: true
---

# 取引所 API

取引所マスタ (市場・タイムゾーン・引け時刻) の一覧、取得、作成、更新、削除。

## エンドポイント

| メソッド | パス | 権限 |
|---|---|---|
| GET | `/api/exchanges` | `stocks:read` |
| POST | `/api/exchanges` | `stocks:manage-data` |
| GET | `/api/exchanges/{exchangeId}` | `stocks:read` |
| PUT | `/api/exchanges/{exchangeId}` | `stocks:manage-data` |
| DELETE | `/api/exchanges/{exchangeId}` | `stocks:manage-data` |

## 入力と出力

作成 (POST) の入力。

| 項目 | 条件 |
|---|---|
| `exchangeId` | 必須。1〜50 文字の英数字とハイフン |
| `name` | 必須。200 文字以内 |
| `key` | 必須。1〜20 文字の英大文字と数字。[ティッカー ID](../term/ticker-id.md) の前半になる。作成後は変えられない |
| `market` | 必須。`JP` か `US`。日足の取得元が決まる ([日足の取得元](../term/daily-bar-source.md))。作成後は変えられない |
| `timezone` | 必須。`America/New_York` か `Asia/Tokyo` |
| `closeTime` | 必須。引け時刻。`HH:MM` (24 時間表記) ([最新取引日と名目引け時刻](../term/trading-day.md)) |

- 更新 (PUT) で変えられるのは `name`、`timezone`、`closeTime` だけ。`exchangeId`、`key`、`market` は受け取らない。送った項目だけを変え、変えた後の取引所全体を検証する
- 出力は `exchangeId`、`name`、`key`、`market`、`timezone`、`closeTime`。一覧は `{ exchanges: [...] }`
- 作成は 201 で `createdAt` を足して返す。単体の取得は `createdAt` と `updatedAt`、更新は `updatedAt` を足して返す (時刻は ISO 8601)
- 削除は `{ success: true, deletedExchangeId }` を返す。その取引所のティッカーなど、関連するデータは確認も削除もしない

## エラー

| 条件 | 状態 | `error` |
|---|---|---|
| 本文が JSON のオブジェクトでない、項目の型が違う | 400 | `INVALID_REQUEST` |
| `market` / `timezone` が許可外の値 | 400 | `INVALID_REQUEST` |
| 上の入力条件を満たさない (複数あるときは `, ` でつなぐ) | 400 | `INVALID_REQUEST` |
| 更新で変える項目が 1 つもない | 400 | `INVALID_REQUEST` |
| 同じ `exchangeId` が既にある (作成) | 400 | `ALREADY_EXISTS` |
| 指定の取引所がない (取得・更新・削除) | 404 | `NOT_FOUND` |

- 更新は、本文を読む前に取引所の有無を確かめる。なければ本文が不正でも 404
- 権限の不足は 401 / 403。形は[API のエラー応答](../term/api-error.md)

## つながり

```mermaid
flowchart TD
    S1[取引所管理画面] -->|作成・更新・削除| A[取引所 API]
    S2[ティッカー管理画面<br/>サマリー画面] -->|一覧の取得| A
    A --> D[(取引所マスタ)]
```

## 理由

- 市場を必須にし、作成後に変えられないようにする。市場で日足の取得元が決まり、同市場平均と市場の荒れの単位にもなる。あとから市場を変えると、すでに保存した日足と確度が、別の市場の取得元と平均で作られたものになるため。市場を変えたいときは、取引所を作り直す
- stock-tracker の `priceSource` (現在価格の取得元) は持たない。現在価格を使う機能 (アラート) を持たないため
