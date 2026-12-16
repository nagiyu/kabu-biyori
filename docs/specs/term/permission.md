---
sources: []
unimplemented: true
---

# 権限とロール

株日和の API と画面は、ログインした利用者のロールが持つ権限で、使える操作を分ける。ロールと権限は stock-tracker と同じものを使う。

## 説明

| 権限 | できること | 持つロール |
|---|---|---|
| `stocks:read` | 取引所・ティッカー・サマリー・確度・チャート・成績の閲覧 | `stock-viewer`、`stock-user`、`stock-admin` |
| `stocks:manage-data` | 取引所とティッカーのマスタ管理。サマリーバッチの手動実行 | `stock-admin` |

- ロールと権限の定義は、コードで持つ (nagiyu/nagiyu-common の `docs/roles-and-permissions.md`)
- `stock-user` が持つ `stocks:write-own` は、株日和では使わない。株日和に利用者ごとのデータがないため。`stock-user` は、株日和では `stock-viewer` と同じことができる
- API は、未ログインなら 401 (`UNAUTHORIZED`)、権限がなければ 403 (`FORBIDDEN`) を返す。本文の形は [API のエラー応答](./api-error.md)
- 画面は、権限のない操作のボタンを出さない。管理系の画面は、権限がなければ「権限エラー」を出す
- 認証セッションは[システム系の API](../api/system.md)が返す

## 理由

- stock-tracker のロールをそのまま使う。権限の名前 (`stocks:*`) は株日和の中身にも合い、利用者も同じ 1 人である。株日和の専用のロールを作ると、nagiyu-common の変更と publish を待つことになり、管理するロールも増えるため。stock-tracker を畳んだあとも、ロールは株日和が使い続ける
- 確度と、その根拠になる成績 (判断軸の成績画面) を、どちらも `stocks:read` で見せる。確度を見る人が、その根拠の成績も見られるべきなため
