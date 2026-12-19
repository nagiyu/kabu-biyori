# CLAUDE.md

## 運用ルール

運用ルール・skill・agent・docs は [nagiyu-platform](https://github.com/nagiyu/nagiyu-platform) にある。
このリポジトリだけでセッションが始まったら、nagiyu-platform を add_repo で足して、その CLAUDE.md を読むこと。

## このリポジトリ固有のこと

- 株日和 (KabuBiyori) のリポジトリ。nagiyu-service-template から作った。東証と米国株の日足から、翌営業日の傾向 (確度) を出す個人用の分析サービスで、要件と仕様は `docs/` にある。アプリとアプリのスタックは、まだ置いていない
- 株日和は stock-tracker の後継であって、代替でも移植でもない。stock-tracker の規則や値を、理由を確かめずに引き継がない。引き継ぐときは、もとの根拠 (何のデータで、何を測って決めたか) を調べ、銘柄の範囲・日足・件数が違う株日和でも成り立つかを確かめる。根拠が見つからないもの、前提が変わって成り立たないものは、決め直す。「stock-tracker から変えないこと」を目的にしない
- サービスごとに違う値は、`infra/lib/service.ts`・`deploy.yml` の `STACK_PREFIX`・`docs-site/src/constants.ts` の `REPOSITORY_NAME`・`infra/package.json` と `capture/package.json` と `docs-site/package.json` の `name` の 6 か所に集めている
- `docs/` の文書は frontmatter の `sources` と `sources_hash` で出典を持ち、PR で `.github/workflows/docs-sources.yml` が検査する。`sources` のコードを変えたら、文書の本文が今のコードと合っているかを見直してから、push の前に手元でハッシュを計算して `sources_hash` に書く。計算の仕方は、nagiyu-workflows の README の「sources_hash の更新」にある。PR のコメントに出るハッシュは、検査が落ちたときの確かめに使い、その値を写すために push しない
- `infra/` は CDK のアプリで、ルートとは別の npm プロジェクト。`npm ci` と各 script は `infra/` で行う
- `capture/` (画面の撮影の仕組み) も、ルートとは別の npm プロジェクト。`npm ci` と各 script は `capture/` で行う。撮影の定義 (`capture/src/service.ts`) は、アプリを置いてから埋めるので、まだ撮る画面を持たない
- `docs-site/` (docs の公開サイト) も、ルートとは別の npm プロジェクト。`npm ci` と各 script は `docs-site/` で行う
- `.claude/skills/exploratory-test/` (探索的テストの、サービスに固有の部分) は雛形で、アプリを置いてから埋める
