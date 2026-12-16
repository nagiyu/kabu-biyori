---
sources: []
---

# ドメインモデル

管理者が取引所とティッカーを登録し、システムが日足から日次サマリーを揃え、判断軸から合成した確度と、その採点の成績を、利用者が確かめるまでに扱う概念。

## 概念

| 概念 | 意味 |
|---|---|
| 利用者 | このサービスを使う本人。ロールが持つ権限で、できる操作が分かれる ([権限とロール](../specs/term/permission.md)) |
| 市場 | 日本 (JP) と米国 (US)。日足の取得元、同市場平均、市場の荒れの単位になる ([日足の取得元](../specs/term/daily-bar-source.md)、[問い](../specs/term/question.md)) |
| 取引所 | 株式が取引される場。市場に属し、タイムゾーンと引け時刻を持つ ([最新取引日と名目引け時刻](../specs/term/trading-day.md)) |
| ティッカー | 個別銘柄。取引所に属する ([ティッカー ID](../specs/term/ticker-id.md)) |
| 日足 | ティッカーの取引日ごとの始値・高値・安値・終値・出来高。市場ごとの取得元から取る ([日足の取得元](../specs/term/daily-bar-source.md)) |
| 日次サマリー | ティッカーの取引日ごとの、その日の日足と、日足から決まるパターンの判定 ([日次サマリー](../specs/term/daily-summary.md)) |
| 判断軸 | 当日までの日足だけから機械的に算出できる、確度の材料。コードで定義する ([判断軸](../specs/term/axis.md)) |
| 問い | 確度が答える対象。方向、荒れ、市場の荒れの 3 つ ([問い](../specs/term/question.md)) |
| 確度 | 翌営業日についての問いに答える確率。予測時点の値として残す ([確度](../specs/term/forecast.md)) |
| 採点結果 | 翌営業日の実績と、確度の当たり外れ |
| 重みのスナップショット | その日の確度の算出に使った、軸の重みと成績の記録 |

## 関係

```mermaid
flowchart TD
    market[市場]
    exchange[取引所]
    ticker[ティッカー]
    bar[日足]
    summary[日次サマリー]
    axis[判断軸]
    question[問い]
    forecast[確度]
    outcome[採点結果]
    snapshot["重みの<br/>スナップショット"]
    exchange -- "属する (1)" --> market
    exchange -- "含む (0..多)" --> ticker
    ticker -- "日ごとに持つ (0..多)" --> bar
    bar -- "判定されて 1 つになる (1)" --> summary
    summary -- "材料になる (1..多)" --> axis
    axis -- "使われる (1..多)" --> question
    axis -- "合成される (1..多)" --> forecast
    question -- "答えを出す (1..多)" --> forecast
    forecast -- "銘柄 × 日で 1 (方向・荒れ)" --> ticker
    forecast -- "市場 × 日で 1 (市場の荒れ)" --> market
    forecast -- "翌営業日に採点される (0..1)" --> outcome
    snapshot -- "算出に使われる (1..多)" --> forecast
```

- 取引所は、必ずどちらかの市場に属する。日足の取得元が市場で決まるため ([取引所・ティッカーの管理](functional/master-data.md))
- 日足は、日次サマリーの一部として持つ。日足だけを別に持たない
- 日次サマリーには確度を入れない。確度は別に持ち、予測時点の値を書き換えない。答え合わせは、確度に追記する ([確度](functional/forecast.md))
- 確度は、銘柄 × 日の方向と荒れ、市場 × 日の市場の荒れの 3 種類を持つ
- 判断軸は DB に持たず、コードで定義する。軸ごとに、使う問いが決まっている ([判断軸](../specs/term/axis.md))
