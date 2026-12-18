---
sources: []
unimplemented: true
---

# シークレット

日足の取得元の API キーを持つ Secrets Manager のシークレット。prod にだけ置き、[取得バッチ](../batch/fetch.md)が実行時に読む。ログインの JWT を検証する `AUTH_SECRET` は、Auth が作るシークレットを読む。

## リソース

| 名前 | 種類 | 用途 | スタック |
|---|---|---|---|
| `nagiyu-kabu-biyori-jquants-api-key-prod` | Secrets Manager のシークレット | J-Quants の API キー | `NagiyuKabuBiyoriSecretsProd` |
| `nagiyu-kabu-biyori-massive-api-key-prod` | Secrets Manager のシークレット | Massive の API キー | `NagiyuKabuBiyoriSecretsProd` |
| `nagiyu-auth-nextauth-secret-{env}` | Secrets Manager のシークレット | `AUTH_SECRET` (Auth が作る) | Auth のスタック |

タグは `Application` が `nagiyu`、`Service` が `kabu-biyori`、`Environment` が環境名。

`AUTH_SECRET` は Auth が作るシークレットを読むだけで、株日和では作らない。全サービス共通の規約は nagiyu-platform の[認証の規約](https://github.com/nagiyu/nagiyu-platform/blob/develop/docs/platform/rules/authentication.md)にある。

## 設定値

| シークレット | 値の形 | 作られたときの値 |
|---|---|---|
| J-Quants | JSON `{"apiKey": "..."}` | `PLACEHOLDER`。実際のキーで上書きする (下の「手順」) |
| Massive | JSON `{"apiKey": "..."}` | 同上 |

- 取得元の API キーのシークレットは、dev に置かない。dev は取得元を呼ばない ([dev への同期](../../requirements/functional/dev-sync.md))
- 米国の控えの EODHD のシークレットは、今は置かない。取得元を EODHD に差し替えるときに、同じ形で足す ([日足の取得元](../term/daily-bar-source.md))

## 環境変数

| 値 | 渡し方 | 渡す先 |
|---|---|---|
| 取得元の API キー | シークレットの名前を環境変数 `JQUANTS_SECRET_NAME`、`MASSIVE_SECRET_NAME` で渡し、ジョブが実行時に Secrets Manager から読む | 取得バッチのジョブ定義 ([バッチの実行環境](./jobs-runtime.md)) |
| `AUTH_SECRET` | デプロイのワークフローが Secrets Manager から読み、CDK の context `nextAuthSecret` で渡す。渡さないと `PLACEHOLDER` | [Web の実行環境](./web-runtime.md)の環境変数 `AUTH_SECRET` |

## 権限

| 誰が | 対象 | 許可する操作 |
|---|---|---|
| 取得バッチのジョブロール | J-Quants と Massive のシークレット | `secretsmanager:GetSecretValue` |
| デプロイの GitHub Actions のロール | `nagiyu-auth-nextauth-secret-{env}` | `secretsmanager:GetSecretValue` ([GitHub Actions のロール](../deploy.md#github-actions-のロール)) |

- 算出・推定・同期のジョブロールと、Web の実行ロールは、取得元のシークレットを読めない

## 理由

- 取得元の API キーを、ジョブ定義の環境変数に値で入れず、ジョブが実行時に読む。値で入れると、ジョブ定義と CloudFormation のテンプレートにキーが残り、それらを読める人にキーが見える ([取得したデータの扱い](../../requirements/non-functional/data-handling.md)の「API キーを他人に使わせない」)。シークレットの名前を渡して実行時に読む形は、nagiyu-niconico-mylist-assistant のバッチが暗号化キーを読む形と同じである
- 実行時に読むので、キーを上書きしたあとに、再デプロイが要らない。次のジョブから新しいキーを使う
- シークレットは `PLACEHOLDER` で作る。キーを入れる前でもデプロイが失敗しない。キーが `PLACEHOLDER` のままなら、取得バッチは取得元を呼ばずに失敗する ([取得バッチ](../batch/fetch.md))

## 手順

### 取得元の API キーを入れる

初回のデプロイでは、シークレットが `PLACEHOLDER` で作られる。取得元で発行した API キーで上書きする。AWS CLI は `--profile nagiyu-prod` を付ける。

```bash
aws secretsmanager put-secret-value \
    --secret-id nagiyu-kabu-biyori-jquants-api-key-prod \
    --secret-string '{"apiKey":"<API キー>"}' \
    --region us-east-1 --profile nagiyu-prod
```

Massive は、`--secret-id` を `nagiyu-kabu-biyori-massive-api-key-prod` にして同じように上書きする。次の取得バッチの起動から、新しいキーを使う。確かめるときは、取得バッチのログで、その市場の取得が進んだことを見る (ログに日足の値は出ない)。
