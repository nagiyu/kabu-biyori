---
sources: []
unimplemented: true
---

# アラーム

失敗を Admin に知らせる仕組み。Web の Lambda 関数のエラー率の CloudWatch アラームと、AWS Batch のジョブの失敗を拾う EventBridge のルール。どちらも、Admin のアラームのトピックへ送る。届いたあとの流れは Admin の[エラー通知の経路](https://github.com/nagiyu/nagiyu-admin/blob/develop/docs/specs/flow/error-notification.md)にある。

## リソース

| 名前 | 種類 | 用途 | スタック |
|---|---|---|---|
| `kabu-biyori-web-error-rate-{env}` | CloudWatch アラーム | [Web の関数](./web-runtime.md)のエラー率 | `NagiyuKabuBiyoriAlarms{Env}` |
| `kabu-biyori-batch-failed-{env}` | EventBridge のルール | [バッチ](./jobs-runtime.md)のジョブの失敗 | `NagiyuKabuBiyoriBatch{Env}` |

`{env}` は `dev` か `prod`。タグは `Application` が `nagiyu`、`Service` が `kabu-biyori`、`Environment` が環境名。

## 設定値

### Web のエラー率

| 項目 | 値 |
|---|---|
| メトリクス | Web の関数の `Errors` |
| 統計 | 平均 (呼び出しあたりの失敗の割合) |
| 期間・評価 | 5 分、1 回 |
| 条件 | 0.05 (5%) を超える |
| データがないとき | 異常としない (`NOT_BREACHING`) |
| アクション | `ALARM` への遷移だけ。Admin のアラームのトピックへ送る |

### バッチの失敗

| 項目 | 値 |
|---|---|
| イベントパターン | `source` が `aws.batch`、`detail-type` が `Batch Job State Change`、`detail.status` が `FAILED`、`detail.jobQueue` が株日和のジョブキューの ARN |
| ターゲット | Admin のアラームのトピック |

- ジョブキューで絞る。同じアカウントのほかのサービスのジョブの失敗を、株日和の名前で送らないため
- Admin は、ジョブ名の先頭の 2 つの語から `serviceId` を `kabu-biyori` に決め、重大度 `critical` で記録する ([alarm-ingest](https://github.com/nagiyu/nagiyu-admin/blob/develop/docs/specs/batch/alarm-ingest.md))。ジョブ名は[バッチの実行環境](./jobs-runtime.md)の「スケジュール」にある

### 通知先

Admin のアラームのトピック。名前と ARN は `@nagiyu/infra-common` の `getAdminAlarmTopicArn` で得る ([アラームのトピック](https://github.com/nagiyu/nagiyu-admin/blob/develop/docs/specs/resource/alarm-topic.md))。株日和は自分のトピックを持たない。

## 理由

- バッチの失敗を EventBridge で拾う。タイムアウトなどでコンテナが止まると、アプリの報告は出ず、Batch はジョブの成否の CloudWatch メトリクスを持たない。ジョブ状態の変化は、プロセスの生死に依らず届く。この形は Admin の決まりである ([エラー通知の経路](https://github.com/nagiyu/nagiyu-admin/blob/develop/docs/specs/flow/error-notification.md))
- アプリで拾える失敗は、バッチがアプリから ErrorEvent を報告する (各バッチの「失敗したとき」)。同じ失敗が、アプリの報告と Batch の失敗の 2 件で届くことがある。取りこぼすより 2 件届くほうがよいとする Admin の決まりに従う
- Web には、エラー率のアラームだけを置く。stock-tracker の Web と同じ条件にする。API の例外は Web がアプリから報告するので、アラームは報告できない失敗 (起動の失敗など) を拾う役である
- 自分のトピックを持たない。購読する人がいないトピックを持っても、通知は届かない。Admin のトピックに送れば、Admin の画面と Web Push に届く
- EventBridge のルールを Admin のトピックへ送るには、Admin のトピックのポリシーが先にデプロイされている必要がある。Admin が同じアカウント・同じリージョンに先にあることを前提にする ([アラームのトピック](https://github.com/nagiyu/nagiyu-admin/blob/develop/docs/specs/resource/alarm-topic.md))
