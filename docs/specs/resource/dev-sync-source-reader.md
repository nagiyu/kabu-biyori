---
sources: []
unimplemented: true
---

# dev-sync の読み取りロール

dev アカウントの[同期バッチ](../batch/dev-sync.md)が、prod アカウントの[市場データのバケット](../data/market-bucket.md)を読むために引き受ける IAM ロール。prod アカウントにだけ作る。

## リソース

| 名前 | 種類 | 置くアカウント | 用途 |
|---|---|---|---|
| `nagiyu-kabu-biyori-dev-sync-source-reader` | IAM ロール | prod | 同期バッチが prod のバケットを読むときの身元。読み取りの権限しか持たない |

- スタックは `NagiyuKabuBiyoriDevSyncSourceReaderProd` で、prod へのデプロイで作られる ([デプロイ先](../deploy.md))
- dev の同期バッチは、ロール名から組み立てた ARN を環境変数 `SOURCE_READER_ROLE_ARN` で受け取る ([バッチの実行環境](./jobs-runtime.md))
- prod と dev のアカウント ID と、このロールと dev 側のジョブロールの名前は、両方のスタックが同じ定数を使う

## 信頼ポリシー

| 項目 | 値 |
|---|---|
| 信頼する主体 | dev アカウントのアカウントプリンシパル |
| 条件 | `aws:PrincipalArn` が `nagiyu-kabu-biyori-dev-sync-job-role-dev` (同期バッチのジョブロール) の ARN と等しい (`ArnEquals`) |

条件により、dev アカウントのうち、同期バッチのジョブロールだけがこのロールを引き受けられる。

## 権限

| 対象 | 許可する操作 |
|---|---|
| `nagiyu-kabu-biyori-market-prod` | `s3:ListBucket`。接頭辞 (`s3:prefix`) が `bars/` か `tickers/` で始まるときだけ |
| `nagiyu-kabu-biyori-market-prod` の `bars/*`、`tickers/*` | `s3:GetObject` |

- 書き込み・削除の操作は許さない
- 算出ファイル (`features/*`) は読めない。dev は自分で算出する ([dev への同期](../../requirements/functional/dev-sync.md))

## 理由

- ロールを prod 側に置くのは、読み取られるデータを持つアカウントの側で、ロールと権限を管理するため。prod のデータへの経路を、prod 側だけで把握できる。サービスごとに持ち、自分の分に絞る規則は、nagiyu-platform の [dev 環境のデータ](https://github.com/nagiyu/nagiyu-platform/blob/develop/docs/platform/rules/dev-data.md)にある
- バケットポリシーで dev のロールに直接読ませる形にしない。prod への入口を、このロール 1 つに絞り、ほかのサービス (stock-tracker、nagiyu-niconico-mylist-assistant) の同期と同じ形にそろえるため
- 信頼ポリシーの主体を、ジョブロールの ARN の直書きにせず、アカウントのプリンシパルと `aws:PrincipalArn` の条件にする。IAM は、存在しないロールをプリンシパルに書くとロールの作成を拒否する。条件にしておけば、prod へのデプロイで、このロールを dev のジョブロールより先に作れる
- 読める範囲を `bars/` と `tickers/` に絞る。写すと決めたもの (日足と銘柄) だけを読めるようにし、ほかのものが dev に流れないようにするため
