---
sources: []
unimplemented: true
---

# 株日和のデプロイ先

株日和は、Web (Lambda の Function URL を CloudFront で配信) と、取得・算出・推定のバッチ (AWS Batch) を AWS に載せる。dev と prod の両方にデプロイする。取得元を呼ぶ取得バッチは prod にだけ置き、dev には、prod の日足と銘柄を写す同期バッチを置く ([dev への同期](../requirements/functional/dev-sync.md))。

## ホスト名

| 環境 | ホスト名 |
|---|---|
| dev | `kabu-biyori.dev.nagiyu.com` |
| prod | `kabu-biyori.nagiyu.com` |

ホスト名は `@nagiyu/infra-common` の `getCloudFrontDomainName` で決まる。DNS レコードは、dev は CloudFront の基底スタックが、prod は shared の CNAME が作る。詳しくは nagiyu-platform の [DNS レコードの作り方](https://github.com/nagiyu/nagiyu-platform/blob/develop/docs/platform/specs/deploy.md#dns-レコードの作り方) を参照。

## スタック

`infra/bin/app.ts` が作る。環境は CDK の context `env` (既定は `dev`) で決まり、`{Env}` は `Dev` または `Prod`。dev と prod は別の AWS アカウントにある。

| スタック | 役割 | 含むリソース |
|---|---|---|
| `NagiyuKabuBiyoriDynamoDB{Env}` | 確度と印の保存 | DynamoDB テーブル ([単一テーブル](./data/main-table.md)) |
| `NagiyuKabuBiyoriS3{Env}` | 日足と銘柄の保存 | S3 バケット ([市場データのバケット](./data/market-bucket.md)) |
| `NagiyuKabuBiyoriSecretsProd` | 取得元の API キー (prod のみ) | Secrets Manager のシークレット ([シークレット](./resource/secrets.md)) |
| `NagiyuKabuBiyoriWebECR{Env}` | Web のイメージの置き場 | ECR リポジトリ `nagiyu-kabu-biyori-web-ecr-{env}` |
| `NagiyuKabuBiyoriJobsECR{Env}` | バッチのイメージの置き場 | ECR リポジトリ `nagiyu-kabu-biyori-jobs-ecr-{env}` |
| `NagiyuKabuBiyoriBatch{Env}` | バッチの実行と起動 | AWS Batch、EventBridge Scheduler のスケジュール ([バッチの実行環境](./resource/jobs-runtime.md))、失敗を拾う EventBridge のルール ([アラーム](./resource/alarms.md))。DynamoDB・S3・Jobs ECR のスタックと、prod では Secrets のスタックに依存する |
| `NagiyuKabuBiyoriLambda{Env}` | Web の実行 | Lambda (Function URL つき) ([Web の実行環境](./resource/web-runtime.md))。DynamoDB・S3・Web ECR のスタックに依存する |
| `NagiyuKabuBiyoriCloudFront{Env}` | Web の配信 | CloudFront、Route53 の ALIAS (dev のみ)。Lambda のスタックに依存する |
| `NagiyuKabuBiyoriAlarms{Env}` | 監視 | CloudWatch アラーム ([アラーム](./resource/alarms.md))。Lambda のスタックに依存する |
| `NagiyuKabuBiyoriDevSyncSourceReaderProd` | 同期が prod のバケットを読むためのロール (prod のみ) | IAM ロール ([dev-sync の読み取りロール](./resource/dev-sync-source-reader.md)) |
| `NagiyuKabuBiyoriGitHubActions{Env}` | このリポジトリの GitHub Actions が AWS に入るためのロール | IAM ロール (dev のアカウントは `kabu-biyori-github-actions-dev` と `-pr`、prod のアカウントは `-prod`) |

- テーブルの名前は `@nagiyu/infra-common` の `getDynamoDBTableName` に `kabu-biyori` を、ECR のリポジトリの名前は `getEcrRepositoryName` に `kabu-biyori-web` と `kabu-biyori-jobs` を渡して決める ([命名](https://github.com/nagiyu/nagiyu-infra-common/blob/develop/docs/naming.md))
- ECR のリポジトリは、prod ではスタックを消しても残し、dev ではイメージごと消す
- CloudFront のスタックは `us-east-1` に固定する (CloudFront の制約)。ほかのスタックのリージョンは、環境変数 `CDK_DEFAULT_REGION` で、未設定なら `us-east-1`
- ジョブキューとジョブ定義の ARN は、命名から組み立てる (`getBatchJobQueueArn`、`getBatchJobDefinitionArn`)。スタック間の Export と Import を使わない

### GitHub Actions のロール

ロールは、同じ名前の GitHub Environment (`dev` / `prod`) のジョブか、PR のジョブ (`-pr`) だけが引き受けられる。権限は、デプロイが実際に使う操作を、このサービスの資材に絞る。

| 権限 | 使うところ |
|---|---|
| CDK の bootstrap のロール (`cdk-hnb659fds-*`) の引き受け | `cdk diff` と `cdk deploy` |
| `nagiyu-kabu-biyori-web-ecr-{env}` と `-jobs-ecr-{env}` への push (push の最後に確かめるマニフェストの読み取りを含む) と、ECR のログイン | イメージの push |
| `nagiyu-auth-nextauth-secret-{env}` の `secretsmanager:GetSecretValue` | `cdk diff` と `cdk deploy` に渡す context |
| `NagiyuKabuBiyori*` のスタックの `cloudformation:DescribeStacks` | スタックの出力の読み取り |
| public ECR のログイン | イメージのビルド (ベースイメージの pull)。今のロールが持つ |

- 取得元の API キーのシークレットは読まない。取得バッチが実行時に読む ([シークレット](./resource/secrets.md))
- 自分の資材の外に及ぶのは、Auth の NextAuth のシークレットの読み取りだけである

## デプロイの流れ

`.github/workflows/deploy.yml` が行う。トリガー、デプロイ先の環境、AWS の認証、並行実行、dev のロックは、今のワークフローのままにする。ロックのキーの形と部品の振る舞いは [nagiyu-workflows の dev のロック](https://github.com/nagiyu/nagiyu-workflows/blob/develop/docs/dev-lock.md) にある。

| 項目 | 内容 |
|---|---|
| トリガー | develop・`integration/**`・master への push (デプロイする資材に関わらないものだけの変更では走らない)。手動実行 (環境と、`diff` か `deploy` か。dev では PR 番号とロックの持ち越し、`hold-only`) |
| デプロイ先の環境 | 手動実行は選んだ環境。master への push は prod、それ以外の push は dev |
| イメージのタグ | コミットの SHA。web と jobs で同じ |

```mermaid
flowchart TD
    A[diff<br/>dev のロック・全スタックの差分] --> R[infrastructure-roles<br/>GitHub Actions のロール]
    R --> B[infrastructure-base<br/>DynamoDB・S3・Secrets・ECR]
    B --> C[build<br/>web・jobs のイメージ]
    C --> D[infrastructure-app<br/>全スタック]
    D --> E[verify<br/>ヘルスチェック]
    E --> F[record-current<br/>dev に載ったものを書く]
```

| ジョブ | 内容 |
|---|---|
| `diff` | dev へデプロイするときは、先にロックを取る。シークレットを取り出し、全スタックの `cdk diff` をログに残す。手動実行で `diff` を選んだときは、ここで終わる |
| `infrastructure-roles` | ロールのスタックをデプロイする。ロールに足した権限が、同じ実行の後続のジョブから効くよう、先に置く |
| `infrastructure-base` | DynamoDB・S3・Web ECR・Jobs ECR のスタックと、prod では Secrets のスタックをデプロイする |
| `build` | ECR のスタックの出力からリポジトリを取り出し、web と jobs のイメージを並行してビルドして push する |
| `infrastructure-app` | シークレットを取り出し、全スタックをデプロイする (`--all`) |
| `verify` | CloudFront のスタックの出力からディストリビューションのドメイン名を取り出し、そのドメインの `/api/health` が 200 を返すまで確かめる |
| `record-current` | dev では、載せたブランチとコミットを、ロックの置き場の `kabu-biyori/current` に書く |

- `--context nextAuthSecret` に Auth のシークレットを渡す。渡さないと仮の値 `PLACEHOLDER` で合成される
- CloudFront のキャッシュ削除は行わない
- バッチは、デプロイのあとの次のスケジュールの起動から、新しいイメージで動く。デプロイの途中で動いていたジョブは、古いイメージのまま最後まで動く

## 理由

- 取得バッチを prod にだけ置く。dev が取得元を呼ぶと、取得元の呼び出しの上限と課金を dev と prod で分け合い、過去の日足の取り込みも 2 回になるため ([dev への同期](../requirements/functional/dev-sync.md))。dev の日足は、prod へリリースして取得バッチが動き始めてから、同期バッチで届く
- ジョブキューとジョブ定義の ARN を、スタックの出力ではなく命名から組み立てる。ジョブ定義はリビジョンが変わるたびに値が変わり、スタック間の Export の値が変わると CloudFormation が更新を拒否するため。nagiyu-niconico-mylist-assistant と同じ扱いである
