---
sources: []
---

# dev への同期

prod が取得元から取った日足と銘柄を、定期に dev へ写す。dev は取得元を呼ばずに、prod と同じ日足から確度を出し、画面で確かめられるようにする。dev を日常利用の場にする方針と、写すデータの分類は、nagiyu-platform の [dev 環境のデータ](https://github.com/nagiyu/nagiyu-platform/blob/develop/docs/platform/rules/dev-data.md)にある。

## 要件

- 日足と銘柄を、prod から dev へ写す。prod が新しい取引日の日足を取り込んだら、その日のうちに dev にも届く
- prod で消えた日足と銘柄は、dev からも消す。dev で書き換えても、次の同期で prod の内容に戻る (後勝ち)
- 何回・いつ流しても同じ結果になる。定期の実行と手で流す実行のどちらも同じである
- dev は取得元を呼ばない。dev には取得元の API キーを置かず、日足を取るバッチも動かさない
- 確度・採点結果・重みのスナップショットは、写した日足から dev のバッチが算出する
- 同期が失敗したときは、Admin に通知が届く

### prod を壊さない

- prod には読むだけにする。prod への書き込みの権限を、どこにも発行しない
- 書き込み先は dev に限る。合成時と実行時の両方で検査し、dev でないものは中止する
- prod への入口を、prod に置く読み取り専用のロール 1 つに絞る。dev の側は、そのロールを引き受ける権限だけを持ち、prod のデータを直接読む権限を持たない
- 写す先の dev も、契約者本人の AWS アカウントの中にある。ほかの場所へは写さない ([取得したデータの扱い](../non-functional/data-handling.md))

## やらないこと

- **確度・採点結果・重みのスナップショットを写すこと**: 日足から算出でき、算出に外部の呼び出しも課金も伴わないため。dev で算出すると、算出の仕組みそのものを dev で確かめられる
- **印を写すこと**: 利用者ごとのデータで、dev で動作確認のために自分で付け、dev で独立に運用するため。理由は nagiyu-platform の [dev 環境のデータ](https://github.com/nagiyu/nagiyu-platform/blob/develop/docs/platform/rules/dev-data.md)にある
- **dev が取得元から日足を取ること**: 日足は外部 API 由来のデータで、platform の規則では dev が自前で取り直すものに当たる。株日和では、次の理由から、その例外として prod から写す
    - 取得元の呼び出しには、回数の上限と課金がある。dev でも取ると、同じ契約の上限を dev と prod で分け合い、prod の取得が上限で止まりうる
    - 過去の日足の取り込みは、J-Quants で 5 年分、Massive で 2 年分と重い。dev でも取ると、同じ取り込みを 2 回行うことになる
    - 取得元の API キーを dev に置かずに済む。キーを使う場所が減る ([取得したデータの扱い](../non-functional/data-handling.md))
- **dev から prod へ逆向きに写すこと**: dev のデータは prod の正にならない
