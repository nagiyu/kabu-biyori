---
sources: []
unimplemented: true
---

# Web の実行環境

画面と API を持つ Next.js の `web` を動かす Lambda 関数と、その実行ロール・ロググループ。関数は ECR のイメージから作り、Function URL を CloudFront で配信する。株日和で Lambda に載せるのは、これだけである。

## リソース

| 名前 | 種類 | 用途 |
|---|---|---|
| `nagiyu-kabu-biyori-web-{env}` | Lambda 関数 (ECR イメージ) | Web 本体 |
| Function URL | Lambda の Function URL | 関数の公開の入口。CloudFront からだけ呼ぶ |
| `nagiyu-kabu-biyori-web-execution-role-{env}` | IAM ロール | 関数の実行ロール |
| `kabu-biyori-web-runtime-{env}` | IAM マネージドポリシー | 実行ロールが持つ業務の権限 |
| `/aws/lambda/nagiyu-kabu-biyori-web-{env}` | CloudWatch Logs のロググループ | 関数のログ |

`{env}` は `dev` か `prod`。関数のスタックは `NagiyuKabuBiyoriLambda{Env}`、配信のスタックは `NagiyuKabuBiyoriCloudFront{Env}` ([デプロイ先](../deploy.md))。

## 設定値

| 項目 | 値 |
|---|---|
| メモリ | 1,024 MB |
| タイムアウト | 30 秒 |
| Function URL の認証 | AWS_IAM。直接呼ぶと 403 になる |
| CloudFront からの呼び出しの許可 | `grantCloudFrontInvoke` が付ける ([Lambda 関数の共通部品](https://github.com/nagiyu/nagiyu-infra-common/blob/develop/docs/lambda-function.md)) |

- 表にない項目 (アーキテクチャ、X-Ray、ログの保持期間、イメージのタグ、タグ) は、[Lambda 関数の共通部品](https://github.com/nagiyu/nagiyu-infra-common/blob/develop/docs/lambda-function.md)の既定値のまま。ロググループは関数のスタックで作る
- エラー率のアラームは[アラーム](./alarms.md)にある

## 環境変数

| 名前 | 意味 | 値の出どころ |
|---|---|---|
| `NODE_ENV` | 実行環境の名前 | 環境名 (`dev` / `prod`) |
| `NAGIYU_ENV` | ログイン用クッキーのドメインの判定に使う環境名 | 環境名 |
| `APP_VERSION` | 死活確認 API が返すバージョン | デプロイ時の環境変数 `APP_VERSION` |
| `DYNAMODB_TABLE_NAME` | [単一テーブル](../data/main-table.md)の名前 | テーブルの名前 |
| `MARKET_BUCKET_NAME` | [市場データのバケット](../data/market-bucket.md)の名前 | バケットの名前 |
| `AUTH_URL`、`NEXT_PUBLIC_AUTH_URL` | Auth サービスの URL | 環境ごとの Auth サービスの URL |
| `APP_URL` | このサービスの URL | `getServiceUrl` の値 |
| `AUTH_SECRET` | ログインのセッションの検証に使う値 | Auth のシークレット。デプロイ時に取り出して渡す ([シークレット](./secrets.md)) |
| `ERROR_EVENTS_TABLE_NAME` | エラー履歴の書き込み先 | [Lambda 関数の共通部品](https://github.com/nagiyu/nagiyu-infra-common/blob/develop/docs/lambda-function.md)が設定する |

- 取得元の API キーは渡さない ([取得したデータの扱い](../../requirements/non-functional/data-handling.md))

## 権限

実行ロールは、AWS 管理ポリシー `AWSLambdaBasicExecutionRole` (ログ)、エラー履歴の書き込み (`dynamodb:PutItem`。共通部品が付ける)、マネージドポリシー `kabu-biyori-web-runtime-{env}` を持つ。

| 対象 | 許可する操作 |
|---|---|
| テーブルとそのインデックス | `dynamodb:Query`、`GetItem` |
| テーブル (PK が `USER#` で始まる項目だけ。`dynamodb:LeadingKeys`) | `dynamodb:PutItem`、`DeleteItem` |
| バケットの `bars/*`、`tickers/*` | `s3:GetObject` |

- Web が書くのは利用者の印だけで、確度とスナップショットは書けない ([単一テーブル](../data/main-table.md))
- 算出ファイル (`features/*`) は読まない。画面に出す確度は、テーブルから読む

## 理由

- `NAGIYU_ENV` を別に持つのは、`NODE_ENV` が Next.js のビルド時に `production` へ置き換えられ、デプロイしたあとの dev と prod の判定に使えないため
- 書き込みの権限を、PK の接頭辞で印に絞る。画面の不具合や乗っ取りで、確度とスナップショット (後から書き換えない記録) が変わらないようにするため
- マネージドポリシーの説明文は変えない。変えるとポリシーが置き換えになり、固定の名前が衝突してデプロイが失敗するため
