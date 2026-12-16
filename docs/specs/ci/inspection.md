---
sources: []
unimplemented: true
---

# 確度の定期点検の起票

確度の点検を依頼する Issue を、毎月自動で起票するワークフロー。点検が要ることと、システムに組み込まず Issue で行う理由は、[確度の整合性](../../requirements/non-functional/forecast-integrity.md)にある。仕組み・頻度・異常の基準の考え方は、stock-tracker の確度の定期点検と同じにする。

## 起点

| ワークフロー | 起点 (cron) | 手動実行 |
|---|---|---|
| `.github/workflows/inspection.yml` | `0 0 1 * *` (毎月 1 日 9:00 JST) | できる (入力 `include_mkt`、既定 `false`) |

権限は `issues: write` と `contents: read`。

## 処理

```mermaid
flowchart TD
    A["重複確認"] -->|open な Issue がある| S["飛ばす (Summary に既存の Issue を書く)"]
    A -->|ない| B["本文を生成する"]
    B --> C["起票する"]
    C --> D["ラベル claude を付ける"]
```

1. 範囲を決める。定期実行では、JST の月が 1、4、7、10 のときに Q-MKT を含め、それ以外の月は含めない。手動実行では、入力 `include_mkt` で選ぶ
2. タイトルを組み立てる。`[株日和 点検] <年>年<月>月 確度の定期点検`。Q-MKT を含むときは `(四半期: Q-MKT を含む)` を足す
3. ラベル `kabu-biyori-inspection` の open な Issue を 1 件探す。あれば Summary に既存の Issue を書いて、以降を飛ばす
4. テンプレート (`.github/workflows/templates/inspection-body.md`) から本文を作る。対象の問いと、Q-MKT の節の有無を置き換える
5. ラベル `kabu-biyori-inspection` を付けて起票する。Assignee とマイルストーンは付けない
6. 起票した Issue に、別の操作でラベル `claude` を付ける。点検は、このラベルで立つ Issue の窓口のセッションが行う

## 失敗したとき

| 場面 | 結果 |
|---|---|
| 同じラベルの open な Issue がある | 起票を飛ばす。失敗ではない |
| 本文の生成、起票の失敗 | その run が失敗する。再実行は手動で行う |

## 理由

- 重複確認は、点検の Issue が open のまま積み上がらないようにする
- `claude` は、起票とは別の操作で最後に付ける。窓口のきっかけは、ラベルを付けるたびに飛び、Issue に付いているラベル全体で絞られる。起票と一緒に付けると、付けたラベルの数だけ窓口が立つ
- 頻度と異常の基準の考え方は、stock-tracker の[確度の定期点検の起票](https://github.com/nagiyu/stock-tracker/blob/develop/docs/specs/ci/inspection.md)の「頻度と異常の基準」と同じにする。基準の値は、点検のテンプレートが持つ。stock-tracker の基準は、stock-tracker の dev の履歴に当てはめて確かめたもので、株日和の取得元の日足で同じ結果になるとは限らない。稼働を始めて最初の点検で、基準を当てはめ直して確かめる
