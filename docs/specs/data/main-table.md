---
sources: []
unimplemented: true
---

# 株日和のテーブル

株日和が持つ、1 つの DynamoDB のテーブル。取引所、ティッカー、日次サマリー、市場ごとの取り込みの記録、確度とその採点・重み・成績の集計を、同じテーブルに種類ごとのキーで保存する。Web とバッチが読み書きする。

## テーブル

| 項目 | 内容 |
|---|---|
| 名前 | `nagiyu-kabu-biyori-main-{env}` (`{env}` は `dev` か `prod`)。スタックは `NagiyuKabuBiyoriDynamoDB{Env}` |
| 課金 | オンデマンド |
| バックアップ | ポイントインタイムリカバリを有効にする (保持 35 日) |
| 暗号化 | AWS 管理のキー |
| 削除したとき | prod は残す (`RETAIN`)。dev はスタックと一緒に消す (`DESTROY`) |

`Type` 属性に、項目の種類 (`Exchange`、`Ticker`、`DailySummary`、`MarketSync`、`Forecast`、`MarketForecast`、`ModelSnapshot`、`PerformanceDaily`) が入る。取引所とティッカーの全件取得は、`Type` で絞るテーブル全体の `Scan` で行う。ほかの取得は、キーとインデックスで行う。

## キー設計

### 項目ごとのキー

| 項目の種類 | PK | SK | インデックスのキー |
|---|---|---|---|
| Exchange (取引所) | `EXCHANGE#{exchangeId}` | `METADATA` | ExchangeTickerIndex: `EXCHANGES` / `EXCHANGE#{exchangeId}` |
| Ticker (ティッカー) | `TICKER#{tickerId}` | `METADATA` | ExchangeTickerIndex: `{exchangeId}` / `TICKER#{tickerId}` |
| DailySummary (日次サマリー) | `SUMMARY#{tickerId}` | `DATE#{date}` | ExchangeSummaryIndex: `{exchangeId}` / `DATE#{date}#{tickerId}` |
| MarketSync (市場ごとの取り込みの記録) | `SYNC#{market}` | `METADATA` | なし |
| Forecast (銘柄 × 日の確度) | `FORECAST#{tickerId}` | `DATE#{date}` | ExchangeSummaryIndex: `FORECAST#{exchangeId}` / `DATE#{date}#{tickerId}` |
| MarketForecast (市場 × 日の確度) | `MARKETFORECAST#{market}` | `DATE#{date}` | なし |
| ModelSnapshot (重みのスナップショット) | `MODEL#{question}#{market}` | `DATE#{date}` | なし |
| PerformanceDaily (予測日ごとの成績の集計) | `PERF#{question}#{market}` | `DATE#{date}` | なし |

- `{date}` は `YYYY-MM-DD`、`{market}` は `JP` か `US`、`{question}` は `DIR`、`VOL`、`MKT` ([確度](../term/forecast.md)、[問い](../term/question.md))
- インデックスのキーの属性名は、`GSI1PK`/`GSI1SK` と `GSI2PK`/`GSI2SK`

### インデックス

2 つとも、項目のすべての属性を射影する。

| インデックス | キー | 使い道 |
|---|---|---|
| `ExchangeTickerIndex` (GSI1) | `GSI1PK` / `GSI1SK` | 取引所ごとのティッカー一覧。取引所の一覧にも使う (`GSI1PK` が `EXCHANGES` の項目) |
| `ExchangeSummaryIndex` (GSI2) | `GSI2PK` / `GSI2SK` | 取引所ごとの日次サマリーと確度を、日付の範囲や最新日で読む |

- 取引所の項目は、ティッカーと同じ `ExchangeTickerIndex` に、パーティションの値を固定の `EXCHANGES` にして載る。ティッカー側のパーティションは取引所 ID なので、取引所 ID に `EXCHANGES` を使えない前提で成り立つ
- 日次サマリーと Forecast は、同じ `ExchangeSummaryIndex` を共有する。Forecast のパーティションの値だけに `FORECAST#` を付けて、取引所単位の取得に Forecast が混ざらないようにする。ソートキーの形式は同じで、日付の昇順、同日内はティッカー ID の昇順に並ぶ
- ソートキーの範囲の上限は、`DATE#{date}#~` のように、末尾に `~` (0x7E) を付けて作る。その日のすべての項目を範囲に含めるため。ティッカー ID は英大文字・数字・`:` だけなので、`~` を超える文字を含まない
- 1 銘柄の日足の系列 (パターン判定の 100 本、チャート) は、DailySummary の PK の指定と SK の範囲で読む
- MarketSync、MarketForecast、ModelSnapshot、PerformanceDaily はインデックスを持たない。パーティションが市場 (と問い) で決まるので、PK の指定と SK の範囲で読める。ModelSnapshot の直前の版は、SK の降順で 1 件だけ読む

## 項目

作成日時と更新日時 (`CreatedAt`、`UpdatedAt`) は、Unix ミリ秒の数値。どの項目の種類にもある (ModelSnapshot と PerformanceDaily は `CreatedAt` だけ)。

### Exchange

| 属性 | 型 | 意味・制約 |
|---|---|---|
| `ExchangeID` | 文字列 | 作成後に変えられない |
| `Name` | 文字列 | 取引所名 |
| `Key` | 文字列 | ティッカー ID の前半 ([ティッカー ID](../term/ticker-id.md))。作成後に変えられない |
| `Market` | 文字列 | `JP` か `US`。必須。作成後に変えられない。ほかの値のときは、その取引所を含む取得をエラーにする |
| `Timezone` | 文字列 | IANA 形式のタイムゾーン |
| `CloseTime` | 文字列 | 引け時刻 (`HH:MM`) ([最新取引日と名目引け時刻](../term/trading-day.md)) |

### Ticker

| 属性 | 型 | 意味・制約 |
|---|---|---|
| `TickerID`、`ExchangeID` | 文字列 | 作成後に変えられない ([ティッカー ID](../term/ticker-id.md)) |
| `Symbol` | 文字列 | シンボル |
| `Name` | 文字列 | 銘柄名 |

### DailySummary

| 属性 | 型 | 意味・制約 |
|---|---|---|
| `TickerID`、`ExchangeID`、`Date` | 文字列 | 作成後に変えられない |
| `Open`、`High`、`Low`、`Close`、`Volume` | 数値 | 日足。分割・併合の調整をしない値 ([日足の取得元](../term/daily-bar-source.md)) |
| `AdjustmentFactor` | 数値 | その日の分割・併合の係数。なければ 1 |
| `PatternResults`、`BuyPatternCount`、`SellPatternCount` | マップ、数値 | 日足から決まるパターンの判定 ([日次サマリー](../term/daily-summary.md)) |

DailySummary は、その日の日足と、日足から決まる判定だけを持つ。一度作ったら書き換えない。

### MarketSync

| 属性 | 型 | 意味・制約 |
|---|---|---|
| `Market` | 文字列 | `JP` か `US` |
| `LastDate` | 文字列 | 最後に取り込んだ日 (`YYYY-MM-DD`)。休場と判定した日も含めて進める ([サマリーバッチ](../batch/summary.md)) |

### Forecast

| 属性 | 型 | 意味・制約 |
|---|---|---|
| `TickerID`、`ExchangeID`、`Market`、`Date` | 文字列 | `Market` は取引所の市場 |
| `AxisValues` | マップ | 軸 ID をキー、軸の値 (数値か点灯の真偽値) を値にする ([判断軸](../term/axis.md)) |
| `Normal` | マップ | 算出に使った平常 (`range`、`volume`) |
| `Probabilities` | マップ | 問い (`DIR`、`VOL`) ごとの確度。確率、基準値、中立帯、寄り、寄与、件数不足の軸を持つ |
| `ModelVersion` | 文字列 | 算出ロジックの版 |
| `Source` | 文字列 | `REPLAY` (リプレイで作った) か `LIVE` (稼働後に作った) |
| `Outcome` | マップ | 翌営業日の答え合わせ。翌営業日の日足が届いてから追記する |

### MarketForecast

Forecast の市場版。`Market`、`Date`、`AxisValues`、`Probabilities` (問いは `MKT` だけ)、`ModelVersion`、`Source`、`Outcome` を持つ。`AxisValues` は市場レベルの軸の値で、数値だけを持つ。

### ModelSnapshot

その日の算出に使った重みなど。

| 属性 | 型 | 意味・制約 |
|---|---|---|
| `Question`、`Market`、`Date` | 文字列 | キーの元 |
| `ModelVersion` | 文字列 | 算出ロジックの版 |
| `Alpha` | 数値 | 正則化の強さ |
| `Weights` | マップ | 軸 ID ごとの重み |
| `Standardization` | マップ | 数値の軸の平均と標準偏差 |
| `Baseline` | 数値 | 基準値 |
| `NeutralBand`、`BandHistory` | マップ、リスト | 中立帯と、確率帯ごとの実績 |
| `AxisStats` | マップ | 軸ごとの成績 |
| `TrainingSize`、`DistinctTrainingDates` | 数値 | 学習に使った行数と、異なる日付の数 |

### PerformanceDaily

| 属性 | 型 | 意味・制約 |
|---|---|---|
| `Question`、`Market`、`Date` | 文字列 | `Date` は予測日 |
| `EvaluatedCount`、`HitCount` | 数値 | 採点した件数と、的中した件数 |
| `AxisStats` | マップ | 軸ごとの件数と的中数 |
| `ProbabilityBands` | リスト | 確率帯ごとの件数、的中数、確率の合計 |

## 理由

### 確度は、日次サマリーと別の項目に、書き換えずに持つ

確度は、予測時点の値を書き換えずに残す。この分け方の理由は[確度](../term/forecast.md)の「予測を日次サマリーから分けて書き換えない」にある。

- 確度は、銘柄 × 日の Forecast と、市場 × 日の MarketForecast という、DailySummary とは別の項目に置く
- 予測時点の値 (軸の値、確率、基準値、中立帯、寄与) は、条件付きの書き込みで一度だけ作る。同じキーがすでにあれば書かず、先に書いた値が残る。ModelSnapshot も同じで、更新と削除の経路を持たない
- 答え合わせ (`Outcome`) は、予測とは別の属性として、あとから追記する。`Outcome` がまだないときだけ書く条件付きの更新で、二重に追記しない
- PerformanceDaily は、予測日ごとの採点件数の集計で、成績画面の期間集計に使う。同じ日を再計算したときは、無条件に置き換える (冪等な再計算)

### stock-tracker のテーブルから変えた点

- 利用者ごとのデータ (Alert、Holding) と、そのインデックス (UserIndex、AlertIndex) を持たない。インデックスの番号は、残る 2 つで振り直す
- 日次サマリーは、取得元の確定した日足から一度だけ作るので、書き換えない。stock-tracker では、揃っていないサマリーを毎時上書きしていた
- 分割・併合の係数 (`AdjustmentFactor`) を足す。調整前の値を保存する理由は[日足の取得元](../term/daily-bar-source.md)にある
- 取り込みの記録 (MarketSync) を足す。理由は[サマリーバッチ](../batch/summary.md)にある
- Forecast の `BackfilledAxes` は持たない。stock-tracker でも書くバッチがなかった

## dev のデータ

| 項目 | dev での作られ方 |
|---|---|
| Exchange、Ticker | dev で、動作確認に要るものを管理画面から登録する。prod から写さない |
| DailySummary、MarketSync | dev のサマリーバッチが、取得元から取って作る |
| Forecast、MarketForecast、ModelSnapshot、PerformanceDaily | dev の確度算出バッチが作る |

- dev と prod は、同じ取得元のアカウントと、その呼び出しの上限を分け合う。上限に当たったときの扱いは[サマリーバッチ](../batch/summary.md)の「上限」にある
- どのデータを写し、どれを dev で作り直すかの規則は [dev 環境のデータ](https://github.com/nagiyu/nagiyu-platform/blob/develop/docs/platform/rules/dev-data.md)にある

## 手順

### 取得元を解約したときにデータを消す

[データの扱い](../../requirements/non-functional/data-handling.md)の「解約したら消す」のための手順。AWS CLI は、環境ごとに `--profile nagiyu-dev` か `--profile nagiyu-prod` を付ける。

1. 解約した取得元の市場の取引所とティッカーを、管理画面から削除する。サマリーバッチが、その市場の日足を取らなくなる
2. その市場のティッカーの DailySummary・Forecast と、その市場の MarketSync・MarketForecast・ModelSnapshot・PerformanceDaily を、キーを指定して削除する
3. ポイントインタイムリカバリの保持 (35 日) に残る分は、ポイントインタイムリカバリを一度無効にしてから有効にし直して消す
