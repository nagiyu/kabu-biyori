---
sources: []
---

# アクセス制御

利用者が使える機能を、持っている権限で分ける。利用者は 1 人だが、ログインとロールの仕組みは、ほかのサービスと同じものを使う。

## 要件

- 権限は、閲覧 (`stocks:read`) と、マスタ管理 (`stocks:manage-data`) の 2 つを使う。ロールは、stock-tracker と同じ `stock-viewer`、`stock-user`、`stock-admin` を使い、新しく作らない。各権限でできることと、ロールとの対応は[権限とロール](../../specs/term/permission.md)にある
- 新しい利用者は、ロールを持たない ([サインイン](https://github.com/nagiyu/nagiyu-platform/blob/develop/docs/services/auth/requirements/functional/sign-in.md))。閲覧するにも、管理者が `stock-viewer` 以上のロールを付ける必要がある。ログインできるだけの人には見せないため
- 権限がない操作は、使えない。拒否のしかたは[API のエラー応答](../../specs/term/api-error.md)に、画面での見え方は各画面の仕様にある
- ロールと権限の定義は、コードで持つ (nagiyu/nagiyu-common の `docs/roles-and-permissions.md`)
- ログインは Auth に任せる。このサービスは、Auth が発行した認証情報を検証して、ロールから権限を判定する ([サインイン](https://github.com/nagiyu/nagiyu-platform/blob/develop/docs/services/auth/requirements/functional/sign-in.md))

## やらないこと

- **ロールの付け外し**: このサービスでは行わない。理由は[目的](../purpose.md)の「扱わない範囲」を参照
- **株日和の専用のロールを作ること**: stock-tracker のロールと権限は、名前も中身も株日和でそのまま使え、利用者も同じ 1 人である。ロールを足すと、nagiyu-common の変更と publish が要り、管理するものが増えるだけのため
- **利用者ごとのデータの分離**: 利用者ごとに持つデータ (保有株式・アラート) を持たない。どの利用者も同じ日次サマリーと確度を見る
