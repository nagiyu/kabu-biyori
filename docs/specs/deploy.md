---
sources: []
unimplemented: true
---

# 株日和のデプロイ先

株日和は、Web アプリ (Lambda の Function URL を CloudFront で配信) と、EventBridge のルールで毎時起動するバッチ Lambda を AWS に載せる。dev と prod の両方にデプロイする。形は stock-tracker にそろえる。

## ホスト名

| 環境 | ホスト名 |
|---|---|
| dev | `kabu-biyori.dev.nagiyu.com` |
| prod | `kabu-biyori.nagiyu.com` |

DNS レコードの作り方は、nagiyu-platform の [DNS レコードの作り方](https://github.com/nagiyu/nagiyu-platform/blob/develop/docs/platform/specs/deploy.md#dns-レコードの作り方) に従う。

## スタック

`infra/bin/app.ts` が作る。環境は CDK の context `env` (既定は `dev`) で決まり、`{Env}` は `Dev` または `Prod`。

| スタック | 役割 | 含むリソース |
|---|---|---|
| `NagiyuKabuBiyoriSecrets{Env}` | シークレット | Secrets Manager のシークレット ([シークレット](./resource/secrets.md)) |
| `NagiyuKabuBiyoriWebECR{Env}` | Web アプリのイメージの置き場 | ECR リポジトリ |
| `NagiyuKabuBiyoriBatchECR{Env}` | バッチのイメージの置き場 | ECR リポジトリ |
| `NagiyuKabuBiyoriDynamoDB{Env}` | データの保存 | DynamoDB テーブル ([株日和のテーブル](./data/main-table.md)) |
| `NagiyuKabuBiyoriLambda{Env}` | Web アプリとバッチの実行 | Lambda ([Web の実行環境](./resource/web-runtime.md)、[バッチの実行環境](./resource/batch-runtime.md)) |
| `NagiyuKabuBiyoriCloudFront{Env}` | Web アプリの配信 | CloudFront |
| `NagiyuKabuBiyoriEventBridge{Env}` | バッチの起動 | EventBridge のルール |
| `NagiyuKabuBiyoriAlarms{Env}` | 監視 | CloudWatch アラーム、通知先の SNS トピック |
| `NagiyuKabuBiyoriGitHubActions{Env}` | このリポジトリの GitHub Actions が AWS に入るためのロール | IAM ロール (dev のアカウントは `kabu-biyori-github-actions-dev` と `-pr`、prod のアカウントは `-prod`) |

CloudFront のスタックは `us-east-1` に固定する (CloudFront の制約)。

### GitHub Actions のロール

権限は、デプロイが実際に使う操作を、このサービスの資材に絞る。stock-tracker のロールから、dev-sync の ECR と、VAPID・Finnhub のシークレットを除き、取得元のシークレットを足したものになる。

| 権限 | 使うところ |
|---|---|
| CDK の bootstrap のロール (`cdk-hnb659fds-*`) の引き受け | `cdk diff` と `cdk deploy` |
| `nagiyu-kabu-biyori-web-ecr-{env}` と `-batch-ecr-{env}` への push と、ECR のログイン | イメージの push |
| `nagiyu-auth-nextauth-secret-{env}`、`nagiyu-kabu-biyori-jquants-api-key-{env}`、`nagiyu-kabu-biyori-massive-api-key-{env}` の `secretsmanager:GetSecretValue` | `cdk diff` と `cdk deploy` に渡す context |
| `NagiyuKabuBiyori*` のスタックの `cloudformation:DescribeStacks` | スタックの出力の読み取り |
| public ECR のログイン | イメージのビルド (ベースイメージの pull) |

## デプロイの流れ

`.github/workflows/deploy.yml` が行う。トリガー、dev のロック、ロールのスタックを先に置くことは、テンプレートの骨格のとおり。骨格のロールのデプロイの後に、次を足す。

```mermaid
flowchart TD
    A[diff<br/>dev のロック・全スタックの差分] --> B[infrastructure-base<br/>ロール・ECR・Secrets]
    B --> C[build<br/>web・batch のイメージ]
    C --> D[infrastructure-app<br/>全スタック]
    D --> E[verify<br/>ヘルスチェック]
```

| ジョブ | 内容 |
|---|---|
| `diff` | dev へデプロイするときは、先にロックを取る。シークレットを取り出し、全スタックの `cdk diff` をログに残す |
| `infrastructure-base` | ロール・Web ECR・Batch ECR・Secrets のスタックをデプロイする |
| `build` | web と batch のイメージを並行してビルドして push する。タグはコミットの SHA |
| `infrastructure-app` | シークレットを取り出し、全スタックをデプロイする (`--all`) |
| `verify` | CloudFront の `/api/health` が 200 を返すまで確かめる。dev では、載せたブランチとコミットを、ロックの置き場の `kabu-biyori/current` に書く |

シークレットの値は、CDK の context で渡す ([シークレット](./resource/secrets.md#環境変数))。

## 理由

- 形を stock-tracker にそろえる。同じ種類のサービスは同じ形にし、1 つ分かれば、ほかも分かるようにするため。stock-tracker から、アラート・Web Push・dev への同期の資材を除いた形になる
