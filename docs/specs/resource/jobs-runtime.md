---
sources: []
unimplemented: true
---

# バッチの実行環境

取得・算出・推定・dev への同期のバッチを動かす AWS Batch (Fargate) の計算環境・ジョブキュー・ジョブ定義と、ジョブを定期に投入する EventBridge Scheduler のスケジュール、ジョブのロールとロググループ。4 つのバッチは、`jobs` パッケージの 1 つのイメージから、ジョブ定義の引数で切り替えて動かす。

## リソース

| 名前 | 種類 | 用途 |
|---|---|---|
| `nagiyu-kabu-biyori-{env}` | AWS Batch の計算環境 (Fargate) | ジョブを動かす |
| `nagiyu-kabu-biyori-{env}` | AWS Batch のジョブキュー | スケジュールがジョブを投入する先 |
| `nagiyu-kabu-biyori-fetch-prod` | AWS Batch のジョブ定義 (prod のみ) | [取得バッチ](../batch/fetch.md) |
| `nagiyu-kabu-biyori-compute-{env}` | AWS Batch のジョブ定義 | [算出バッチ](../batch/compute.md) |
| `nagiyu-kabu-biyori-forecast-{env}` | AWS Batch のジョブ定義 | [推定バッチ](../batch/forecast.md) |
| `nagiyu-kabu-biyori-dev-sync-dev` | AWS Batch のジョブ定義 (dev のみ) | [同期バッチ](../batch/dev-sync.md) |
| セキュリティグループ | EC2 のセキュリティグループ | ジョブのタスクに付ける。外向きの通信はすべて許可する |
| (自動で付く名前) | IAM ロール (タスク実行ロール) | イメージの取得とログの出力。全ジョブ定義で共有する |
| `nagiyu-kabu-biyori-fetch-job-role-prod` | IAM ロール (prod のみ) | 取得バッチのコンテナが持つ権限 |
| `nagiyu-kabu-biyori-jobs-job-role-{env}` | IAM ロール | 算出バッチと推定バッチのコンテナが持つ権限 |
| `nagiyu-kabu-biyori-dev-sync-job-role-dev` | IAM ロール (dev のみ) | 同期バッチのコンテナが持つ権限 |
| `nagiyu-kabu-biyori-{種類}-{添字}` | EventBridge Scheduler のスケジュール | 下の「スケジュール」 |
| 名前は CDK が決める | IAM ロール | Scheduler がジョブを投入するためのロール |
| `/aws/batch/nagiyu-kabu-biyori-{env}` | CloudWatch Logs のロググループ | ジョブのログ |

`{env}` は `dev` か `prod`。スタックは `NagiyuKabuBiyoriBatch{Env}`、イメージの置き場は `NagiyuKabuBiyoriJobsECR{Env}` の ECR リポジトリ ([デプロイ先](../deploy.md))。タグは `Application` が `nagiyu`、`Service` が `kabu-biyori`、`Environment` が環境名。

## 設定値

### 計算環境とジョブキュー

| 項目 | 値 |
|---|---|
| 計算環境の最大 vCPU | 16 |
| 計算環境の置き場所 | 共有 VPC のパブリックサブネット (`importSharedVpc`) |
| ジョブキューの優先度 | 1 (計算環境は 1 つ) |

### ジョブ定義

| ジョブ定義 | vCPU | メモリ | タイムアウト (1 試行) | 起動のコマンド |
|---|---|---|---|---|
| fetch | 1 | 2,048 MB | 3,600 秒 | `node jobs/dist/index.js fetch --market Ref::market` |
| compute | 2 | 8,192 MB | 3,600 秒 | `node jobs/dist/index.js compute --market Ref::market` |
| forecast | 4 | 16,384 MB | 43,200 秒 | `node jobs/dist/index.js forecast --market Ref::market` |
| dev-sync | 1 | 2,048 MB | 3,600 秒 | `node jobs/dist/index.js dev-sync` |

- `Ref::market` は、投入のときのパラメータ `market` (`JP` か `US`) に置き換わる
- 試行回数は 1 (Batch は再試行しない)。止まった分は、次のスケジュールの起動が続きから進める ([信頼性](../../requirements/non-functional/reliability.md))
- ジョブのパブリック IP は付ける。取得元と AWS の API に、NAT を通さずに出るため
- イメージは、ECR リポジトリの、デプロイ時の環境変数 `IMAGE_TAG` のタグ。なければデプロイが失敗する
- ログの保持期間は 1 週間。ログのストリームの接頭辞はジョブ定義の名前 (`fetch` など)。スタックを消すと一緒に消える

### スケジュール

時刻は UTC。毎時、決まった分にジョブキューへ 1 件投入する (SubmitJob)。

| スケジュール | 環境 | 式 | ジョブ名 | ジョブ定義 | パラメータ |
|---|---|---|---|---|---|
| `nagiyu-kabu-biyori-fetch-jp` | prod | `cron(5 * * * ? *)` | `kabu-biyori-fetch-jp` | fetch | `market=JP` |
| `nagiyu-kabu-biyori-fetch-us` | prod | `cron(5 * * * ? *)` | `kabu-biyori-fetch-us` | fetch | `market=US` |
| `nagiyu-kabu-biyori-dev-sync` | dev | `cron(15 * * * ? *)` | `kabu-biyori-dev-sync` | dev-sync | なし |
| `nagiyu-kabu-biyori-compute-jp` | 両方 | `cron(25 * * * ? *)` | `kabu-biyori-compute-jp` | compute | `market=JP` |
| `nagiyu-kabu-biyori-compute-us` | 両方 | `cron(25 * * * ? *)` | `kabu-biyori-compute-us` | compute | `market=US` |
| `nagiyu-kabu-biyori-forecast-jp` | 両方 | `cron(45 * * * ? *)` | `kabu-biyori-forecast-jp` | forecast | `market=JP` |
| `nagiyu-kabu-biyori-forecast-us` | 両方 | `cron(45 * * * ? *)` | `kabu-biyori-forecast-us` | forecast | `market=US` |

- `flexibleTimeWindow` は OFF、状態は ENABLED。スケジュールは既定のスケジュールグループに入る
- ジョブ名は `kabu-biyori-` で始める。Admin がジョブ名の先頭の 2 つの語から `serviceId` を `kabu-biyori` に決めるため ([alarm-ingest](https://github.com/nagiyu/nagiyu-admin/blob/develop/docs/specs/batch/alarm-ingest.md))
- 同じジョブ名のジョブが前の回から動き続けているときは、後から投入されたジョブが何もせずに終わる (各バッチの「起点」)

## 環境変数

ジョブ定義が渡す値。

| 名前 | ジョブ定義 | 意味 | 値の出どころ |
|---|---|---|---|
| `NAGIYU_ENV` | すべて | 環境名 | `dev` か `prod` |
| `AWS_REGION` | すべて | リージョン | スタックのリージョン |
| `MARKET_BUCKET_NAME` | すべて | [市場データのバケット](../data/market-bucket.md)の名前。dev-sync では書き込み先 | バケットの名前 |
| `DYNAMODB_TABLE_NAME` | forecast | [単一テーブル](../data/main-table.md)の名前 | テーブルの名前 |
| `BATCH_JOB_QUEUE` | すべて | 同じ名前のジョブが動いているかを確かめるジョブキュー | ジョブキューの名前 |
| `JQUANTS_SECRET_NAME`、`MASSIVE_SECRET_NAME` | fetch | 取得元の API キーのシークレット名 | [シークレット](./secrets.md) |
| `SOURCE_READER_ROLE_ARN` | dev-sync | prod のバケットを読むために引き受けるロールの ARN | [dev-sync の読み取りロール](./dev-sync-source-reader.md)。prod のアカウント ID とロール名の定数から組み立てる |
| `SOURCE_BUCKET_NAME` | dev-sync | 読む prod のバケットの名前 | `nagiyu-kabu-biyori-market-prod` |
| `ERROR_EVENTS_TABLE_NAME` | すべて | エラー履歴の書き込み先 | `nagiyu-error-events-{env}` |

## 権限

| ロール | 対象 | 許可する操作 |
|---|---|---|
| タスク実行ロール | AWS 管理ポリシー `AmazonECSTaskExecutionRolePolicy`、ジョブの ECR リポジトリ | イメージの取得とログの出力 |
| fetch | バケットの `bars/*`、`tickers/*` | `s3:GetObject`、`s3:PutObject` |
| fetch | バケット | `s3:ListBucket` |
| fetch | J-Quants と Massive のシークレット | `secretsmanager:GetSecretValue` |
| jobs (compute、forecast) | バケットの `bars/*`、`tickers/*`、`features/*` | `s3:GetObject` |
| jobs | バケットの `features/*` | `s3:PutObject` |
| jobs | バケット | `s3:ListBucket` |
| jobs | テーブルとそのインデックス | `dynamodb:Query`、`GetItem`、`PutItem`、`UpdateItem`。PK が `USER#` で始まる項目 (`dynamodb:LeadingKeys`) は拒否する |
| dev-sync | [dev-sync の読み取りロール](./dev-sync-source-reader.md) | `sts:AssumeRole` だけ。prod のバケットへ直接の権限はない |
| dev-sync | dev のバケットの `bars/*`、`tickers/*` | `s3:PutObject`、`s3:DeleteObject` |
| dev-sync | dev のバケット | `s3:ListBucket` |
| fetch、jobs、dev-sync | ジョブキュー | `batch:ListJobs` (同じ名前のジョブが動いているかを確かめる) |
| fetch、jobs、dev-sync | [エラーイベントのテーブル](https://github.com/nagiyu/nagiyu-platform/blob/develop/docs/platform/specs/data/error-events.md) | `dynamodb:PutItem` (`grantErrorEventsWrite` が付ける) |
| Scheduler のロール | ジョブキューとジョブ定義 | `batch:SubmitJob` |

- どのロールも `DeleteItem` を持たない。確度とスナップショットは書き換えず、消すのは、解約のときと、使わなくなった版を片付けるときの手作業だけ ([単一テーブル](../data/main-table.md))
- 取得元の API キーを読めるのは、fetch のロールだけ ([取得したデータの扱い](../../requirements/non-functional/data-handling.md))

## 理由

- 実行基盤を AWS Batch (Fargate) にする。推定は、市場の全銘柄の、全期間の軸の値と答えを読んで、問い × 市場ごとに 1 つのモデルを推定する。過去の日足を取り込んだ直後は、日本は 5 年分の取引日を 1 日ずつ進める。どちらも Lambda の 15 分の上限を前提に区切ると、区切りの扱いが算出の規則に入り込み、結果の再現性を確かめにくくなる ([確度の整合性](../../requirements/non-functional/forecast-integrity.md))。Batch なら時間の上限を気にせずに 1 回で進められ、止まっても次の起動で続きから進める
- 取得と算出も、推定と同じ Batch に載せる。同じイメージ・同じ失敗の通知の経路にそろえ、Lambda と Batch の 2 つの実行基盤を持たないため。Lambda は画面と API だけにする ([Web の実行環境](./web-runtime.md))
- バッチを 1 つのイメージにまとめ、ジョブ定義の引数で切り替える。4 つのバッチは同じライブラリ (`forecast`、`market`、`records`) を使い、別のイメージにしても中身がほぼ同じになるため。資源の量とロールが違うので、ジョブ定義は分ける
- ロールを取得 (fetch)、算出と推定 (jobs)、同期 (dev-sync) の 3 つに分ける。API キーを読むのを取得だけに、prod への入口を同期だけに絞るため
- ジョブの資源の量は暫定である。推定の 16 GB は、日本の 5 年分の全銘柄のサンプルを、軸ごとの数値の配列としてメモリに載せる見込みから決めた。実際の日足で動かして、足りなければ上げる
- 推定のタイムアウトを 12 時間にする。過去の日足を取り込んだ直後に、全期間を 1 回で進めるため。12 時間で終わらなくても、次の起動で続きから進む。現行でない版のさかのぼりは、1 回の起動で 45 分までにして、現行の版の毎時の算出と推定を止めない ([推定バッチ](../batch/forecast.md))
- 毎時起動する。取得元の当日分の出る時刻は確約されておらず、取りこぼした日を取り戻すにも、定期の起動が要る。取得・算出・推定の順に、同じ時の中で 20 分ずつずらす。取得元が日足を出してから、遅くとも 2 時間ほどで確度がそろう。次の取引の開始 (東証は日本時間の 9:00、米国は米国東部時間の 9:30) までには十分に間に合う
- dev では取得バッチを置かず、同期バッチで prod の日足を写す ([dev への同期](../../requirements/functional/dev-sync.md))。dev の算出と推定は、prod と同じスケジュールで、写した日足から算出する
