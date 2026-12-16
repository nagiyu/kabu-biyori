---
sources: []
---

# セキュリティ

外部 API の資格情報と、ログの扱いの水準。取得元の API キーと、バッチと Web のログを対象にする。

## 要求水準

- **外部 API キーの扱い**: 取得元 (J-Quants・Massive) の API キーは、Secrets Manager で管理し、実行環境へ注入する ([シークレット](../../specs/resource/secrets.md))。キーを使うのはサマリーバッチだけで、Web には渡さない
- **ログにキーを出さない**: 取得元の呼び出しの失敗をログや Admin への報告に出すときは、URL のクエリやヘッダーに含まれる API キーを出さない
- **アクセス制御**: [アクセス制御](../functional/access-control.md)と[データの扱い](data-handling.md)に従う

## やらないこと

なし
