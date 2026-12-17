---
sources: []
unimplemented: true
---

# 同期バッチ (dev-sync)

prod の[市場データのバケット](../data/market-bucket.md)の日足と銘柄 (`bars/` と `tickers/`) を、dev のバケットへ写す。dev にだけ置く。要件は [dev への同期](../../requirements/functional/dev-sync.md)にある。

## 起点

- 毎時のスケジュールが、パラメータなしでジョブを投入する。prod の取得バッチの 10 分後に動く。スケジュールとジョブ定義は[バッチの実行環境](../resource/jobs-runtime.md)にある
- 手で流すときも、同じジョブ定義で投入する (下の「手順」)
- 起動したら、まずジョブキューに同じジョブ名 (`kabu-biyori-dev-sync`) で先に投入されたジョブが動いていないかを確かめる。動いていれば、何もせずに終わる

## 対象から外れる条件

| 条件 | 扱い |
|---|---|
| キーが `bars/` か `tickers/` で始まらない (算出ファイル `features/` など) | 写さず、消さない。dev で算出したものを残す |

## 処理

```mermaid
flowchart TD
    A{① 書き込み先が<br/>-dev で終わる} -->|いいえ| X([例外で中止])
    A -->|はい| B[② 読み取りロールを引き受ける]
    B --> C[③ prod と dev の<br/>対象のキーを一覧する]
    C --> D[④ dev にないか ETag が違う<br/>オブジェクトを写す]
    D --> E[⑤ prod にないものを<br/>dev から消す]
    E --> F([件数をログに出して終了])
```

| 段 | 内容 |
|---|---|
| ① | 書き込み先のバケット名 (`MARKET_BUCKET_NAME`) が `-dev` で終わらなければ、読み書きの前に例外で止める。環境変数 `SOURCE_READER_ROLE_ARN` がないときも止める |
| ② | [dev-sync の読み取りロール](../resource/dev-sync-source-reader.md)を引き受ける (`AssumeRole`)。prod は、このロールの認証情報で読むだけ。dev の書き込みは、ジョブロール自身の認証情報で行う |
| ③ | prod と dev のバケットを、接頭辞 `bars/` と `tickers/` で `ListObjectsV2` し、キーと ETag を集める |
| ④ | dev にないキーと、ETag が違うキーを、prod から読んで dev に書く。進み具合 (`bars/{market}/cursor.json`) は、市場ごとに、その市場のほかのオブジェクトを写し終えてから最後に写す |
| ⑤ | ③ の一覧で、dev にあって prod にないキーを消す |

- 写すのは、prod の取得バッチが書いたものそのままである。中身を読み替えない
- 進み具合を最後に写す。dev の算出バッチは、進み具合の日付までを算出するので、日ファイルがそろう前の日付を算出しない ([算出バッチ](./compute.md))
- 何回流しても同じ結果になる。途中で止まっても、次の起動で、残りの差分だけを写す

## 失敗したとき

| 場面 | 扱い |
|---|---|
| 書き込み先の検査、ロールの引き受け、S3 の読み書きの失敗 | ErrorEvent を報告し (重大度 `error`)、終了コード 1 で終わる。Batch のジョブも失敗になり、Admin に別にもう 1 件届く ([アラーム](../resource/alarms.md)) |
| タイムアウトなどでコンテナが止まった | アプリは報告できない。Batch のジョブの失敗として Admin に届く |

- 報告の仕組みと `serviceId` は[取得バッチ](./fetch.md)と同じ
- 途中で失敗しても、それまでに写したオブジェクトは戻さない。次の起動が、残りの差分から進む
- ログには、写した件数、消した件数、対象の件数だけを出す。中身は出さない ([取得したデータの扱い](../../requirements/non-functional/data-handling.md))

## つながり

```mermaid
flowchart TD
    SC[EventBridge Scheduler<br/>毎時] --> DS[同期バッチ<br/>dev]
    DS -->|AssumeRole| R[prod: 読み取りロール]
    R --> P[(prod のバケット<br/>bars・tickers)]
    DS -->|写す・消す| D[(dev のバケット<br/>bars・tickers)]
    D --> C[dev の算出バッチ]
    DS -.->|失敗| AD[Admin へエラー通知]
```

## 理由

- 書き込み先の検査を、合成時と実行時の両方で行う。合成時は、`MARKET_BUCKET_NAME` が `-dev` で終わらないジョブ定義を作らない (CDK の合成を止める)。prod のバケットへの書き込み権限が、合成の時点で発行されることを防ぐため。実行時は、環境変数を差し替えて投入されたときに備えるため
- ETag で比べる。日ファイルと銘柄ファイルは 1 回の PutObject で書くので、ETag は中身の MD5 になり、同じ中身なら同じ値になる。中身を読まずに差分が分かる
- 写すのを差分に絞る。銘柄ファイルは 1 日に約 1.65 万個が作り直されるが、日ファイルは市場ごとに 1 日 1 個しか増えない。毎回すべてを写すと、5 年分の日ファイルを毎時写し直すことになる
- 毎時動かす。prod の取得バッチが日足を取り込んだ回の、すぐ後に写すため。差分がない回は、一覧を取るだけで終わる
- Lambda ではなく Batch で動かす。過去の日足を取り込んだ直後は、数千個の日ファイルと約 1.65 万個の銘柄ファイルを写すことになり、ほかのバッチと同じ実行基盤にそろえるため ([バッチの実行環境](../resource/jobs-runtime.md))

## 手順

### 手で流す

スケジュールを待たずに写すときは、dev のアカウントで、同じジョブ定義を投入する。

```bash
aws batch submit-job \
  --profile nagiyu-dev --region us-east-1 \
  --job-name kabu-biyori-dev-sync \
  --job-queue nagiyu-kabu-biyori-dev \
  --job-definition nagiyu-kabu-biyori-dev-sync-dev
```

結果は、ロググループ `/aws/batch/nagiyu-kabu-biyori-dev` の、写した件数と消した件数で確かめる。
