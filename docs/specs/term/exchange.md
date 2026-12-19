---
sources: []
unimplemented: true
---

# 取引所

銘柄が上場する場。1 つの[市場](./market.md)に属する。

## 説明

- 取引所と、銘柄がどの取引所に上場するかは、[日足の取得元](./daily-bar-source.md)が返す銘柄の情報から作る。人は登録しない ([日足の取得と蓄積](../../requirements/functional/daily-bars.md))
- 取引所は、銘柄の表示に使う属性で、算出の単位にはならない。ベンチマークや市場の荒れは[市場](./market.md)を単位にする
- 取引所は銘柄の ID に含めない。上場先が変わっても、銘柄の ID は変わらない ([銘柄](./ticker.md))
