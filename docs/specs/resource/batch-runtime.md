---
sources: []
unimplemented: true
---

# バッチの実行環境

日次サマリーの生成と確度の算出を動かす 2 つの Lambda 関数と、その実行ロール、関数を起動する EventBridge のルール。関数は同じ ECR のイメージから、起動するハンドラーだけを変えて作る。

## リソース

| 名前 | 種類 | 用途 |
|---|---|---|
| `nagiyu-kabu-biyori-batch-summary-{env}` | Lambda 関数 (ECR イメージ) | [サマリーバッチ](../batch/summary.md) |
| `nagiyu-kabu-biyori-batch-forecast-{env}` | Lambda 関数 (ECR イメージ) | [確度算出バッチ](../batch/forecast.md) |
| `nagiyu-kabu-biyori-batch-execution-role-{env}` | IAM ロール | 2 関数が共有する実行ロール |
| `kabu-biyori-batch-{種類}-{env}` | EventBridge のルール | 関数ごとに 1 つ |
| `/aws/lambda/{関数名}` | CloudWatch Logs のロググループ | 各関数のログ |

`{env}` は `dev` か `prod`、`{種類}` は `summary`、`forecast`。名前と、関数の既定値は [Lambda 関数の共通部品](https://github.com/nagiyu/nagiyu-infra-common/blob/develop/docs/lambda-function.md)のとおり。

## 設定値

| 関数 | メモリ | タイムアウト | 予約済み同時実行数 | スケジュール |
|---|---|---|---|---|
| summary | 512 MB | 15 分 | 1 | `rate(1 hour)` |
| forecast | 1024 MB | 15 分 | 1 | `rate(1 hour)` |

- 表にない項目は、[Lambda 関数の共通部品](https://github.com/nagiyu/nagiyu-infra-common/blob/develop/docs/lambda-function.md)の既定値のまま
- 再試行と DLQ は、コードが指定しない。AWS の既定に従う
- ルールは、dev と prod のどちらでも作る

## 環境変数

| 名前 | 関数 | 意味 | 値の出どころ |
|---|---|---|---|
| `NODE_ENV` | 全部 | 実行環境の名前 | 環境名 (`dev` / `prod`) |
| `DYNAMODB_TABLE_NAME` | 全部 | [メインのテーブル](../data/main-table.md)の名前 | `nagiyu-kabu-biyori-main-{env}` |
| `JQUANTS_API_KEY`、`MASSIVE_API_KEY` | summary | 取得元の API キー | [シークレット](./secrets.md) |
| `KABU_BIYORI_FORECAST_BATCH_FUNCTION_NAME` | summary | 確度算出バッチの関数名 | `nagiyu-kabu-biyori-batch-forecast-{env}` |

## 権限

実行ロールの権限のうち、共通部品の既定で付くもの (ログの書き込み、X-Ray、エラー履歴への書き込み) は[Lambda 関数の共通部品](https://github.com/nagiyu/nagiyu-infra-common/blob/develop/docs/lambda-function.md)に従う。足すのは次の 2 つ。

| 対象 | 許可する操作 |
|---|---|
| [メインのテーブル](../data/main-table.md)とそのインデックス | `Query`、`Scan`、`GetItem`、`UpdateItem`、`PutItem` |
| 確度算出バッチの関数 | `lambda:InvokeFunction` |

- `DeleteItem` は持たない。バッチはデータを消さない
- Secrets Manager を読む権限は持たない。シークレットの値は、デプロイのときに環境変数へ入る

## 理由

- バッチを処理の目的ごとに別の関数・別のルールに分ける。一方の処理が失敗しても他方に影響しない障害分離になり、関数ごとにメモリとタイムアウトを決められるため
- summary のタイムアウトを 15 分にし、同時実行を 1 にする。過去の日足の取り込みは、取得元の呼び出しの間隔を空けながら進むので時間がかかる。同時に 2 つ走ると、呼び出しの上限を分け合ってしまい、同じ日の取得が重なる
- forecast のタイムアウトと同時実行の理由は、stock-tracker と同じである。手動で起動するリプレイが Lambda の上限の 15 分に収まる前提で上限いっぱいにし、通常モードが 1 回で処理する日数に上限を持つので、並列にしても意味がない
