# CLAUDE.md

## 運用ルール

運用ルール・skill・agent・docs は [nagiyu-platform](https://github.com/nagiyu/nagiyu-platform) にある。
このリポジトリだけでセッションが始まったら、nagiyu-platform を add_repo で足して、その CLAUDE.md を読むこと。

## このリポジトリ固有のこと

- サービスのリポジトリのテンプレート。中身は、サービスに共通の部分 (作った直後の手順・ワークフローの骨格・GitHub Actions 用のロール) だけで、アプリとアプリのスタックは持たない。テンプレートのリポジトリには、デプロイ先が無いので、`deploy.yml` は、リポジトリ名の条件で止めている。探索するアプリも無いので、`weekly-exploratory-test.yml` も同じく止めている。文書が雛形で読ませる実態が無いので、docs のサイトを公開する `docs-pages-deploy.yml` も同じく止めている
- サービスごとに違う値は、`infra/lib/service.ts`・`deploy.yml` の `STACK_PREFIX`・`docs-site/src/constants.ts` の `REPOSITORY_NAME`・`infra/package.json` と `capture/package.json` と `docs-site/package.json` の `name` の 6 か所に集めている
- `docs/` の文書は frontmatter の `sources` と `sources_hash` で出典を持ち、PR で `.github/workflows/docs-sources.yml` が検査する。`sources` のコードを変えたら、文書の本文が今のコードと合っているかを見直してから、push の前に手元でハッシュを計算して `sources_hash` に書く。計算の仕方は、nagiyu-workflows の README の「sources_hash の更新」にある。PR のコメントに出るハッシュは、検査が落ちたときの確かめに使い、その値を写すために push しない
- `infra/` は CDK のアプリで、ルートとは別の npm プロジェクト。`npm ci` と各 script は `infra/` で行う
- `capture/` (画面の撮影の仕組み) も、ルートとは別の npm プロジェクト。`npm ci` と各 script は `capture/` で行う。テンプレートが持つのは、サービスに依らない部分だけで、撮影の定義 (`capture/src/service.ts`) は撮る画面を持たない
- `docs-site/` (docs の公開サイト) も、ルートとは別の npm プロジェクト。`npm ci` と各 script は `docs-site/` で行う
- `.claude/skills/exploratory-test/` (探索的テストの、サービスに固有の部分) は雛形で、テンプレートから作ったリポジトリで埋める
