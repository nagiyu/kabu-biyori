---
sources: []
unimplemented: true
---

# サマリー API

取引所ごとの[日次サマリー](../term/daily-summary.md) (その日の日足、パターン、確度) の取得と、サマリーバッチの手動実行。

## エンドポイント

| メソッド | パス | 権限 |
|---|---|---|
| GET | `/api/summaries` | `stocks:read` |
| POST | `/api/summaries/refresh` | `stocks:manage-data` |

## 入力と出力

- 一覧 (`/api/summaries`) は、問い合わせの `date` (`YYYY-MM-DD`) を任意で受ける。省略すると、取引所ごとの最新の日付になる
- 一覧の出力は `{ exchanges, marketForecasts }`
    - `exchanges`: 取引所ごとに `exchangeId`、`exchangeName`、`market`、`date` (サマリーがなければ `null`)、`summaries`
    - `marketForecasts`: 市場 `JP` と `US` の「市場の荒れ予報」。`market`、`date`、`forecast` (`probability`、`baseline`、`lean`、`lowSample`。なければ `null`)。日付は、`date` の指定があればそれ、なければその市場の取引所の最新の日付のうち新しいもの
- 銘柄ごとの項目

| 項目 | 内容 |
|---|---|
| `tickerId`、`symbol`、`name` | 銘柄。`symbol` と `name` はマスタから補い、なければティッカー ID から作る |
| `date`、`open`、`high`、`low`、`close`、`volume`、`updatedAt` | その日の日足 |
| `buyPatternCount`、`sellPatternCount` | 成立したパターンの数 (買い、売り)。判定がない銘柄は 0 |
| `forecast` | `dir` と `vol` の確率 (`probability`、`baseline`、`lean`)、`lit` (点灯したパターン数。`total`、`buy`、`sell`)。その日の確度がなければ `null` |

- 更新 (`/api/summaries/refresh`) は、[サマリーバッチ](../batch/summary.md) (Lambda) を待たずに起動して 202 を返す。関数名は環境変数 `KABU_BIYORI_SUMMARY_BATCH_FUNCTION_NAME` で決める

## 処理

一覧は、確度・市場の荒れ予報の取得が失敗しても、その部分を空にして 200 を返す。

```mermaid
flowchart TD
    A[取引所とティッカーを読む] --> B[取引所ごとにサマリーを読む]
    B --> C[取引所ごとに確度を読む]
    C --> D{確度の取得に失敗}
    D -->|はい| E[その部分を空にして Admin へ報告]
    D -->|いいえ| F[市場ごとの荒れ予報を読む]
    E --> F
    F --> G[200 で返す]
```

## エラー

| 条件 | 状態 | `error` |
|---|---|---|
| `date` が `YYYY-MM-DD` として不正 (一覧) | 400 | `INVALID_DATE` |
| 上記以外の失敗 (更新では、バッチの起動に失敗したとき) | 500 | `INTERNAL_ERROR` |

- 権限の不足は 401 / 403。形は[API のエラー応答](../term/api-error.md)

## つながり

```mermaid
flowchart TD
    S[サマリー画面] -->|一覧・更新| A[サマリー API]
    A -->|更新を起動| B[サマリーバッチ]
    B --> D[(日次サマリー)]
    A --> D
    B2[確度算出バッチ] --> F[(確度)]
    A --> F
```

## 理由

- 銘柄 1 件を返す `/api/summaries/{tickerId}` は持たない。stock-tracker では、チャート画面が選んだ銘柄のサマリーを読むのに使っていた。株日和では、銘柄の詳細はサマリー画面の一覧の行から開き、一覧の項目をそのまま使えるため
