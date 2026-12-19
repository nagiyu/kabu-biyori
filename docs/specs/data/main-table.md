---
sources: []
unimplemented: true
---

# 単一テーブル

確度とその採点結果、重みのスナップショット、利用者の印を、キーの形で分けて入れる DynamoDB の 1 つのテーブル。確度とスナップショットは[推定バッチ](../batch/forecast.md)が書き、印は Web が書く。日足と銘柄は持たない ([市場データのバケット](./market-bucket.md))。

## テーブル

| 項目 | 内容 |
|---|---|
| 名前 | `nagiyu-kabu-biyori-dynamodb-{env}` (`{env}` は `dev` か `prod`)。スタックは `NagiyuKabuBiyoriDynamoDB{Env}` |
| 課金 | オンデマンド |
| 暗号化 | AWS 管理のキー |
| バックアップ | ポイントインタイムリカバリを有効にする |

| 環境 | 書き手 | スタックを消したとき |
|---|---|---|
| prod | prod の推定バッチと Web | テーブルを残す |
| dev | dev の推定バッチと Web。prod から写さない ([dev への同期](../../requirements/functional/dev-sync.md)) | テーブルを消す |

## キー設計

| 項目の種類 | PK | SK | GSI1PK / GSI1SK |
|---|---|---|---|
| Forecast (銘柄 × 日の確度) | `FORECAST#{version}#{tickerId}` | `DATE#{date}` | `FORECAST#{version}#{market}#{date}` / `{tickerId}` |
| MarketForecast (市場 × 日の確度) | `MARKETFORECAST#{version}#{market}` | `DATE#{date}` | なし |
| Snapshot ([重みのスナップショット](../term/weight-snapshot.md)) | `SNAPSHOT#{version}#{question}#{market}` | `DATE#{date}` | なし |
| Mark ([印](../term/mark.md)) | `USER#{userId}` | `MARK#{kind}#{tickerId}` | なし |

- `{version}` は算出ロジックの版 (`v1` など。[確度](../term/forecast.md)の「版」)、`{tickerId}` は `{市場}:{コード}` ([銘柄](../term/ticker.md))、`{market}` は `JP` か `US`、`{date}` は確度の基準日 (その市場の現地の日付、`YYYY-MM-DD`)、`{question}` は `DIR`、`VOL`、`MKT` ([問い](../term/question.md))、`{kind}` は `HELD` (保有) か `FAVORITE` (お気に入り)、`{userId}` は Auth の利用者 ID

| 取得 | 読み方 |
|---|---|
| 一覧: 市場の最新の取引日の、全銘柄の確度 | MarketForecast の PK を SK の降順で 1 件読んで日付を得て、GSI1 を `FORECAST#{version}#{market}#{date}` で読む |
| 詳細: 1 銘柄の最新の確度 | Forecast の PK を SK の降順で 1 件読む |
| チャート: 1 銘柄の直近 50 本に成立したパターン | Forecast の PK を SK の降順で 50 件読む |
| 市場の荒れ予報 | MarketForecast の PK を SK の降順で 1 件読む |
| 詳細の確率帯の実績と軸の成績 | その確度と同じ問い・市場・日付の Snapshot を、キーで 1 件読む |
| 利用者の印 | Mark の PK を読む。種類で絞るときは SK の接頭辞 `MARK#{kind}#` |

- Web は、どの取得でも、`{version}` に現行の版を入れて読む。ほかの版の項目は、画面からは読まない

### インデックス

| インデックス | キー | 射影 | 使い道 |
|---|---|---|---|
| `GSI1` | `GSI1PK` / `GSI1SK` | `INCLUDE`: `Dir`、`Vol`、`NoForecastReason` | 一覧。1 市場 1 日の全銘柄の確度を、確率とラベルだけで読む |

- 射影を一覧に要る属性に絞る。米国の約 12,500 銘柄を 1 度に読んでも、数ページで済むようにするため。寄与 (`Contributions`) や軸の値は、詳細で Forecast の本体から読む

## 項目

どの種類も、作成日時 `CreatedAt` (Unix ミリ秒) を持つ。

### Forecast

その日に日足がある銘柄ごとに 1 件。確率が出せない日も、軸の値を記録するために作る ([確度](../term/forecast.md))。

| 属性 | 型 | 意味・制約 |
|---|---|---|
| `TickerID`、`Market`、`Date` | 文字列 | キーの元 |
| `AxisValues` | マップ | 軸 ID をキーに、軸の値 (点灯型は真偽値、数値型は数値)。値を出せない軸は持たない ([判断軸](../term/axis.md)) |
| `Dir`、`Vol` | マップ | 問いごとの確度。`Probability` (確率)、`Baseline` (基準値)、`Lean` (寄り。方向は `UP`・`DOWN`・`NEUTRAL`、荒れは `HIGH`・`NEUTRAL`)。確率を出せない問いでは持たない |
| `Contributions` | マップ | 問いごとに、軸 ID をキーにした確率への寄与 (pt) |
| `NoForecastReason` | マップ | 確率を出せない問いごとの理由。`NO_MODEL` (学習の日付が 30 日分そろっていない)、`INSUFFICIENT_HISTORY` (平常を出せるだけの日足がない)、`BENCHMARK` (ベンチマーク自身の方向、またはベンチマークの日足がない日の市場の荒れ) |
| `ModelVersion` | 文字列 | 算出ロジックの版。キーの元 |
| `Outcome` | マップ | [採点結果](../term/outcome.md)。翌営業日の算出ファイルから追記する |

### MarketForecast

市場 × 日で 1 件。その (市場, 日付) の推定の最後に書く。

| 属性 | 型 | 意味・制約 |
|---|---|---|
| `Market`、`Date` | 文字列 | キーの元 |
| `AxisValues` | マップ | 市場レベルの軸の値 |
| `Mkt` | マップ | 市場の荒れの確度。`Probability`、`Baseline`、`Lean`、`Reference` (出した確率と同じ確率帯の採点済みの予測が 30 件に満たず、参考値であること) |
| `Contributions` | マップ | 軸 ID をキーにした確率への寄与 (pt) |
| `Live` | 真偽値 | この項目を書く時点で、その版が現行の版で、基準日が市場の最新の取引日だった (当時の予測) なら真。それ以外 (リプレイ) は偽。その (版, 市場, 日付) の銘柄の確度にも当てはまる |
| `NoForecastReason`、`ModelVersion`、`Outcome` | | Forecast と同じ |

- MarketForecast があることが、その版の、その (市場, 日付) の推定がすべて済んだ印になる。一覧は、現行の版の MarketForecast がある最新の日付の確度を出す ([確度](../../requirements/functional/forecast.md))

### Snapshot

[重みのスナップショット](../term/weight-snapshot.md)の項目を、そのまま属性に持つ (`ModelVersion`、`Lambda`、`Weights`、`Standardization`、`Baseline`、`NeutralBand`、`BandHistory`、`ProbabilityBands`、`AxisStats`、`TrainingSize`、`DistinctTrainingDates`)。

### Mark

| 属性 | 型 | 意味・制約 |
|---|---|---|
| `UserID`、`TickerID`、`Kind` | 文字列 | キーの元 |

- 印が付いていることを、項目があることで表す。外すと項目を消す

## 書き方

| 種類 | 書き方 |
|---|---|
| Forecast、MarketForecast、Snapshot | 同じキーの項目がないときだけ書く (`attribute_not_exists`)。すでにあれば書かず、先に書いた値が残る。更新と削除の経路を持たない。算出の決め方を変えたときは、別の版のキーに書く |
| Forecast と MarketForecast の `Outcome` | `Outcome` がまだないときだけ書く条件付きの更新。二重に追記しない |
| Mark | 付けるときは書き (同じキーなら上書き)、外すときは消す |

- 推定バッチのロールは、PK が `USER#` で始まる項目を読み書きできない。Web のロールが書けるのは、PK が `USER#` で始まる項目だけ ([バッチの実行環境](../resource/jobs-runtime.md)、[Web の実行環境](../resource/web-runtime.md))

## 理由

- 確度を、算出ファイルとは別に、ここに書き換えずに持つ。確度は「当時画面に出した値が当たったか」を確かめるためにある ([確度の整合性](../../requirements/non-functional/forecast-integrity.md))。条件付きの書き込みで一度だけ作り、答え合わせを後から追記する
- 版をキーの先頭に入れる。算出の決め方を変えたときに、前の版の記録を残したまま、新しい版の記録を並べて持ち、同じ期間の成績を比べるため ([確度](../term/forecast.md)の「版ごとに記録する」)。版を属性に持つだけだと、同じ銘柄 × 日に 1 つの版しか置けない
- `Live` を、銘柄ごとではなく MarketForecast に 1 つ持つ。MarketForecast は、その日の推定の最後に 1 度だけ書くので、推定が途中で止まって再開しても、同じ日の中で値が割れない
- `Live` は、書いた時点の状況で決まる値で、同じ入力から同じ結果になる算出の出力には含めない。さかのぼって算出した確度と、当時出した確度の成績を分けて見るために持つ
- 一覧のための GSI を持つ。一覧は 1 市場 1 日の全銘柄を読むので、Forecast の本体 (軸の値と寄与を含む) を読むと、1 回の表示で数十 MB を読むことになる
- 印を、種類ごとに別の項目にする。保有とお気に入りは独立なので、片方の付け外しが、もう片方を読み直さずに済む
- 推定バッチと Web の書き込みを、PK の接頭辞で分ける。推定バッチが利用者の印に触れず、Web が確度を書き換えられないようにするため

## 手順

### 取得元を解約したときに、その市場の分を消す

[市場データのバケット](./market-bucket.md)の「手順」の続き。すべての版について、その市場の Forecast (PK が `FORECAST#{version}#{market}:` で始まる)、MarketForecast (`MARKETFORECAST#{version}#{market}`)、Snapshot (`SNAPSHOT#{version}#{question}#{market}`) を消す。印は日足から作った値ではないので残す。

1. 対象の項目のキーを `Scan` で集め、1 件ずつ `DeleteItem` で消す
2. ポイントインタイムリカバリの保持期間に残る分は、ポイントインタイムリカバリを一度無効にしてから有効にし直して消す

### 使わなくなった版の記録を消す

算出する版の一覧から外した版は、算出が止まるが、記録は残る。1 つの版の Forecast は、過去の日足の全期間で約 1,100 万件 (東証 約 4,000 銘柄 × 約 1,200 取引日、米国 約 12,500 銘柄 × 約 500 取引日) あり、版の数だけ保存の量が増える。成績を比べ終えて要らなくなった版は、次の手順で消す。現行の版と、現行だったことのある版は消さない。当時画面に出した確度の、ただ 1 つの記録である。

1. その版が、コードの算出する版の一覧になく、現行の版になったことがないことを、コードの履歴で確かめる
2. PK が `FORECAST#{version}#`、`MARKETFORECAST#{version}#`、`SNAPSHOT#{version}#` で始まる項目のキーを `Scan` で集め、1 件ずつ `DeleteItem` で消す
3. [市場データのバケット](./market-bucket.md)の「手順」で、その版の算出ファイルを消す
