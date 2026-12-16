---
sources: []
unimplemented: true
---

# API のエラー応答

株日和の API が失敗したときに返す共通の形と、500 以上を Admin へ報告する仕組み。

## 説明

- 本文は `{ error: <コード>, message: <日本語の説明> }` の形。検証の失敗では `details` (エラーの配列) が付くことがある
- 各 API のエラー表に書くコードは、この形の `error` の値である

| 失敗の種類 | 状態 | `error` |
|---|---|---|
| 未ログイン | 401 | `UNAUTHORIZED` |
| 権限なし | 403 | `FORBIDDEN` |
| 入力の不正 | 400 | `INVALID_REQUEST` (API ごとに、項目を表すコードを使うことがある) |
| 対象が見つからない | 404 | `NOT_FOUND` |
| 想定していない失敗 | 500 | `INTERNAL_ERROR` |

- 状態が 500 以上になったときは、[ErrorEvent](https://github.com/nagiyu/nagiyu-platform/blob/develop/docs/platform/specs/term/error-event.md) として Admin へ報告する
- 401 と 403 の条件は[権限とロール](./permission.md)
