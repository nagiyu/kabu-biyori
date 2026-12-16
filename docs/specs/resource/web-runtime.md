---
sources: []
unimplemented: true
---

# Web の実行環境

Next.js の Web を動かす Lambda 関数と、その実行ロール。関数は ECR のイメージから作り、Function URL を CloudFront から呼ぶ。

## リソース

| 名前 | 種類 | 用途 |
|---|---|---|
| `nagiyu-kabu-biyori-web-{env}` | Lambda 関数 (ECR イメージ) | Web 本体 |
| Function URL | Lambda の Function URL | 関数の公開の入口。前段の CloudFront から呼ばれる ([デプロイ先](../deploy.md)) |
| `nagiyu-kabu-biyori-web-execution-role-{env}` | IAM ロール | 関数の実行ロール |
| `/aws/lambda/nagiyu-kabu-biyori-web-{env}` | CloudWatch Logs のロググループ | 関数のログ |

## 設定値

| 項目 | 値 |
|---|---|
| メモリ | 1024 MB |
| Function URL の認証 | AWS_IAM。直接呼ぶと 403 になる |

- 表にない項目は、[Lambda 関数の共通部品](https://github.com/nagiyu/nagiyu-infra-common/blob/develop/docs/lambda-function.md)の既定値のまま

## 環境変数

| 名前 | 意味 | 値の出どころ |
|---|---|---|
| `NODE_ENV` | 実行環境の名前 | 環境名 (`dev` / `prod`) |
| `NAGIYU_ENV` | ログイン用 Cookie のドメインの判定に使う環境名 | 環境名 |
| `APP_VERSION` | 死活確認 API が返すバージョン | デプロイ時の環境変数 `APP_VERSION`。なければ `1.0.0` |
| `DYNAMODB_TABLE_NAME` | [メインのテーブル](../data/main-table.md)の名前 | `nagiyu-kabu-biyori-main-{env}` |
| `AUTH_SECRET` | ログインの JWT を検証する鍵 | [シークレット](./secrets.md) |
| `AUTH_URL`、`NEXT_PUBLIC_AUTH_URL` | ログインのリダイレクト先の Auth の URL | 環境ごとの Auth の URL |
| `APP_URL` | このサービスの公開 URL | [デプロイ先](../deploy.md)のホスト名 |
| `KABU_BIYORI_SUMMARY_BATCH_FUNCTION_NAME` | サマリーバッチを手動で起動するときの関数名 | `nagiyu-kabu-biyori-batch-summary-{env}` |

- 取得元の API キーは Web に渡さない。Web は取得元を呼ばない

## 権限

共通部品の既定で付くもののほかに、次の 2 つを足す。

| 対象 | 許可する操作 |
|---|---|
| [メインのテーブル](../data/main-table.md)とそのインデックス | `Query`、`GetItem`、`PutItem`、`UpdateItem`、`DeleteItem`、`Scan` |
| サマリーバッチの関数 | `lambda:InvokeFunction` (サマリーの手動更新。非同期で呼ぶ) |
