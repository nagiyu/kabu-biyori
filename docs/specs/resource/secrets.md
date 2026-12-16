---
sources: []
unimplemented: true
---

# シークレット

日足の取得元 (J-Quants・Massive) の API キーを持つ Secrets Manager のシークレット。値は、デプロイのときに読まれ、サマリーバッチの環境変数に入る。ログインの JWT を検証する `AUTH_SECRET` は、Auth が作るシークレットを読む。

## リソース

| 名前 | 種類 | 用途 | スタック |
|---|---|---|---|
| `nagiyu-kabu-biyori-jquants-api-key-{env}` | Secrets Manager のシークレット | J-Quants の API キー | `NagiyuKabuBiyoriSecrets{Env}` |
| `nagiyu-kabu-biyori-massive-api-key-{env}` | Secrets Manager のシークレット | Massive の API キー | `NagiyuKabuBiyoriSecrets{Env}` |
| `nagiyu-auth-nextauth-secret-{env}` | Secrets Manager のシークレット | `AUTH_SECRET` (Auth が作る) | Auth のスタック |

`{env}` は `dev` か `prod`、`{Env}` は `Dev` か `Prod`。

`AUTH_SECRET` は Auth が作るシークレットを読むだけで、株日和では作らない。全サービス共通の規約は nagiyu-platform の[認証の規約](https://github.com/nagiyu/nagiyu-platform/blob/develop/docs/platform/rules/authentication.md)にある。

## 設定値

| シークレット | 値の形 | 作られたときの値 |
|---|---|---|
| J-Quants | JSON `{"apiKey": "..."}` | `PLACEHOLDER`。実際のキーで上書きする (下の「手順」) |
| Massive | JSON `{"apiKey": "..."}` | `PLACEHOLDER`。実際のキーで上書きする (下の「手順」) |

- dev と prod は、同じ取得元のアカウントの、同じ API キーを入れる。J-Quants の呼び出しの上限はアカウント単位で、キーを分けても増えない。Massive は、上限を超えるために複数のアカウントを使うことを規約で禁じている
- キーを使うのは、サマリーバッチだけ ([バッチの実行環境](./batch-runtime.md))。Web には渡さない

## 環境変数

シークレットの値は、デプロイのワークフロー (`.github/workflows/deploy.yml`) が Secrets Manager から読み、CDK の context で渡す。実行中の Lambda は Secrets Manager を読まない。

| シークレットの値 | CDK の context | 環境変数 |
|---|---|---|
| J-Quants の `apiKey` | `jquantsApiKey` | `JQUANTS_API_KEY` ([summary](./batch-runtime.md)) |
| Massive の `apiKey` | `massiveApiKey` | `MASSIVE_API_KEY` ([summary](./batch-runtime.md)) |
| `AUTH_SECRET` | `nextAuthSecret` | `AUTH_SECRET` ([Web](./web-runtime.md)) |

- context が渡されないときは、仮の値 `PLACEHOLDER` が入る
- 値を変えたら、株日和を再デプロイしないと動いている Lambda に届かない
- 実行ロールは Secrets Manager を読む権限を持たない。読むのは、デプロイの GitHub Actions のロールだけ ([デプロイ先](../deploy.md))

## 理由

- 仮の値 `PLACEHOLDER` でシークレットを作り、デプロイのときに環境変数へ渡す。キーを入れる前でもデプロイは失敗せず、入れたあとは再デプロイで有効になる。実行時に Secrets Manager を読まないので、実行ロールに読み取りの権限を付けずに済む。stock-tracker の Finnhub の API キーと同じ扱いである

## 手順

AWS CLI は、環境ごとに `--profile nagiyu-dev` か `--profile nagiyu-prod` を付ける。

### 取得元の API キーを入れる

初回のデプロイでは、シークレットが `PLACEHOLDER` で作られる。取得元のダッシュボードで発行した API キーで上書きしてから、再デプロイする。

1. シークレットの値を上書きする (`{source}` は `jquants` か `massive`)

    ```bash
    aws secretsmanager put-secret-value \
        --secret-id nagiyu-kabu-biyori-{source}-api-key-{env} \
        --secret-string '{"apiKey":"<API キー>"}' \
        --region us-east-1 --profile nagiyu-{env}
    ```

2. 株日和を再デプロイする。`.github/workflows/deploy.yml` を手動実行する ([デプロイ先](../deploy.md))
3. 確かめる。サマリーバッチのログで、その市場の日足を取れていることを見る。取れないときは、Lambda の環境変数が `PLACEHOLDER` のままではないかを見る
