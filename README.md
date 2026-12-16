<!-- nagiyu-service-template から作ったサービスのリポジトリの README の雛形。サービス名と説明を書き換えて使う -->

# サービス名

<!-- このサービスが何かを 1〜2 文で書く。目的と要件は docs/ にある -->

運用ルール・skill・agent・docs の正本は [nagiyu-platform](https://github.com/nagiyu/nagiyu-platform) にある。

## 作った直後にやること

<!-- やり終えたら、この節は消す -->

### テンプレートから作るとき

- 「Include all branches」はオフのままにする。オンにすると、ブランチどうしの履歴がつながらず、`develop` から `master` への PR を作れなくなる
- 作ったら、`develop` から `master` を切る

### GitHub の設定

- Settings → General
  - Default branch を `develop` にする
  - Pull Requests → Automatically delete head branches を ON にする
- Settings → Pages の「Build and deployment」の Source を「GitHub Actions」にする。docs のサイトの公開に要る。`integration/**` からも公開するときは、Settings → Environments → `github-pages` の「Deployment branches and tags」に `integration/**` を足す (既定では、既定のブランチの `develop` からしか公開できない)
- Settings → Rules → Rulesets で、ブランチの保護を設定する

### サービスごとに違う値を書き換える

テンプレートが持つものの中で、書き換えるのは次の 6 か所だけで、ほかはここから組み立てる。テンプレートに書いてある値は、nagiyu-service-template 自身のもの。

| 場所 | 値 |
|---|---|
| `infra/lib/service.ts` | サービス名、スタック名の接頭辞、リポジトリ、リポジトリの ID (`gh api repos/{owner}/{repo} --jq .id`) |
| `.github/workflows/deploy.yml` の `env.STACK_PREFIX` | `infra/lib/service.ts` の `stackPrefix` と同じ値 |
| `infra/package.json` と `infra/package-lock.json` の `name` | `@nagiyu/infra-<サービス名>` |
| `capture/package.json` と `capture/package-lock.json` の `name` | `@nagiyu/<サービス名>-capture` |
| `docs-site/src/constants.ts` の `REPOSITORY_NAME` | リポジトリ名。docs のサイトの公開先のパス (`https://nagiyu.github.io/<リポジトリ名>/`) と、出典のリンク先は、ここから作る |
| `docs-site/package.json` と `docs-site/package-lock.json` の `name` | `@nagiyu/<サービス名>-docs-site` |

### 画面の撮影を埋める

`capture/` (画面の撮影の仕組み) は、サービスに依らない部分だけを持つ。撮影の定義は `capture/src/service.ts` にあり、`run.ts` はそれだけを読む。テンプレートの定義は撮る画面を持たないので、そのままでは撮影は止まる。アプリを置いたら、次を埋める。

- `capture/src/service.ts` の値を、サービスのものに書き換える。サービス名、撮る端末、撮影用にサービスを起動する方法 (作業ディレクトリ・ビルド・起動のコマンド・ポート・起動を待つパス・環境変数ファイル・先に要るビルド成果物)、画面の日時として固定する時刻、既定のロール
- 画面ごとのシナリオを書き、`scenarios` に並べる。シナリオと、撮影に使うデータが多くなったら、`capture/src/` にファイルを分けてよい
- サービスに、データを初期化する `POST /api/test/reset` を用意するか、`resetData` で初期化の仕方を差し替える
- `@playwright/test` の版を、アプリの E2E と同じにする
- 「画面の撮影」の節を、サービスの撮り方 (ルートで先に要るビルドなど) に合わせる

### 探索的テストを埋める

探索的テストの Issue は、`.github/workflows/weekly-exploratory-test.yml` が週に 1 本立て、ラベル `claude` で Issue の窓口を呼ぶ。進め方の指針は nagiyu-platform の `exploratory-test` スキルにあり、このリポジトリが持つのは、サービスに固有の部分 (`.claude/skills/exploratory-test/`) だけ。テンプレートのスキルは雛形なので、アプリを置いたら、次を埋める。

- 探索担当に渡すパス (`<web ディレクトリ>`・`<docs ディレクトリ>`・`<CI ワークフロー>`) を、アプリの置き方に合わせる
- 起動の手順に、事前のビルドと、`.env.test` に足す環境変数を書く
- AWS が要る画面を探索するなら、偽のサーバーを `scripts/` に置き、起動の手順と「同梱物」に書く。画面の撮影も同じものを使うなら、ここ 1 か所に持つ
- 勘所は、探索を回して分かったものを足していく。最初は空でよい

ワークフローは、テンプレートのリポジトリでは止めていて、テンプレートから作ったリポジトリで動く。アプリを置く前は探索するものが無いので、最初の Issue が立つ前に埋めるか、立った Issue を閉じる。

### アプリを置く

アプリの置き方 (ルートに 1 つ置くか、npm workspaces で core・web・batch などを並べるか) と、アプリのスタックは、テンプレートに無い。形は、先に外へ出した同じ形のサービス (アプリ 1 つなら nagiyu-tools、core・web・batch なら nagiyu-niconico-mylist-assistant) にそろえ、次を足す。

- アプリと、その `Dockerfile`
- `infra/` に、アプリのスタック (ECR・Lambda・CloudFront など)。`infra/bin/app.ts` に並べる
- `infra/lib/github-actions-stack.ts` のロールに、デプロイが使う権限 (イメージの push など)
- `check.yml` に、アプリの検査 (lint・整形・テスト・ビルド・Docker のビルド・E2E)。`integration/**` 向けと `develop` 向けで流すものを、nagiyu-platform の [サービスの PR 検証](https://github.com/nagiyu/nagiyu-platform/blob/develop/docs/platform/specs/ci/service-verify.md) の「Fast と Full の出し分け」のとおりに、`github.base_ref` を見て出し分ける
- `deploy.yml` に、ロールのデプロイの後の段取り (イメージのビルドと push、アプリのスタックのデプロイ、デプロイ後の確認)。足したジョブにも、`infrastructure-roles` と同じく、`diff` の出力 `proceed` を見る条件を付ける。dev に載ったものを書く `record-current` の `needs` は、デプロイの最後のジョブに付け替える
- 版をどの `package.json` で持つかを決め、「ブランチとリリース」に書く

### AWS と Environment

ロールができるまで CI は AWS に入れないので、ロールのスタックは、最初の 1 回だけ人が画面から作る。

1. `infra/` で、ロールのスタックのテンプレートを合成する: `npx cdk synth --context env=dev <接頭辞>GitHubActionsDev`
2. dev のアカウントの us-east-1 で、CloudFormation の画面からスタックを作る
    - スタック名は、合成したスタックの名前にそろえる
    - パラメータ `BootstrapVersion` は既定のまま
    - 「機能」で、IAM のカスタム名の承認 (`CAPABILITY_NAMED_IAM`) にチェックを入れる
    - ロール `<リポジトリ名>-github-actions-dev` と `-pr` ができる (サービス名ではなく、リポジトリ名から作られる)
3. Settings → Environments に `dev` を作り、変数 `AWS_ROLE_ARN` に dev のロールの ARN を置く
4. Settings → Secrets and variables → Actions → Variables (リポジトリの変数) に、`AWS_PR_ROLE_ARN` として pr のロールの ARN を置く。PR の Docker のビルドが、public ECR へのログインに使う。PR のジョブは Environment を使わないので、Environment ではなくリポジトリの変数にする
5. prod も、prod のアカウントで 1〜3 を同じように行う (`env=prod`、Environment `prod`)。pr のロールは dev のアカウントにだけできる
6. Actions から `deploy` を手で起動し、`mode: diff` で、変数とロールが正しいことを確かめる

### ファイル

- この README の、サービス名と説明を書き換える
- `CLAUDE.md` の「このリポジトリ固有のこと」の、テンプレートについての行を書き換える
- `docs/README.md` (docs のサイトのホーム) の、サービス名と説明を書き換える
- `docs/` の雛形を書き換える。`requirements/purpose.md`・`requirements/domain-model.md`・`specs/deploy.md` は、サービスに 1 本だけ置く文書なので、その場所のまま書く。ほかの種別は、同じディレクトリの `example.md` を `<name>.md` に写して書く。`example.md` は、要らない種別のものも含めて消す。`specs/ci/docs.md` (docs の検査と公開の仕様) は、サービスに依らないので、そのまま残す
- `CODEOWNERS` を見直す

## 構成

| 場所 | 中身 |
|---|---|
| `infra/` | AWS CDK のアプリ。ルートとは別の npm プロジェクト。GitHub Actions 用のロールのスタックを持つ |
| `.claude/skills/exploratory-test/` | 探索的テストの、サービスに固有の部分 (起動の手順と勘所、偽のサーバー)。進め方の指針は nagiyu-platform の `exploratory-test` スキルにある |
| `capture/` | 画面の仕様 (`docs/specs/screen/`) に載せるスクリーンショットを撮る仕組み。ルートとは別の npm プロジェクト |
| `docs-site/` | `docs/` を GitHub Pages に公開する VitePress のサイト。ルートとは別の npm プロジェクト |
| `docs/` | 要件と仕様。置き方は `docs/layout.json` にあり、nagiyu-platform の `docs/services/<service>/` に `specs/ci/` を足したもの。種別ごとの雛形は、nagiyu-service-template の `docs/` にある |

## 開発

`infra/` は `infra/` の中で `npm ci` してから、各 script を使う。

```sh
cd infra
npm ci
npm run lint
npm run format:check
npm run build
npm run synth -- --context env=dev --quiet
```

`capture/` と `docs-site/` も同じく、それぞれの中で `npm ci` してから、各 script を使う (lint・format:check・test:coverage と、型の確かめの `npx tsc -p .`。`docs-site/` は、サイトのビルドの `npm run build` も)。

PR では `.github/workflows/check.yml` が検査を流す。

## 画面の撮影

`docs/images/screen/` の画像は、手で撮らず、`capture/` で撮る。web をビルドして起動し、データを初期化して状態を作って、スマホと PC の幅で撮る。web を動かすため、ルートと `capture/` の両方で `npm ci` が要る。

```sh
npm ci
cd capture
npm ci
npm run capture                     # 全部の画面を撮り直す
npm run capture -- --screen <画面>  # 画面を絞る (繰り返して複数指定できる)
```

| 環境変数 | 使いどころ |
|---|---|
| `CAPTURE_OUT_DIR` | 出力先を変える。撮り直して差分が出ないかを、今の画像と比べるとき |
| `CAPTURE_BASE_URL` | web を起動せず、その URL を撮る。シナリオを試すとき |
| `CAPTURE_CHROMIUM_PATH` | Playwright の版に合うブラウザが無い環境で、ほかの Chromium を使う |

- 画面と状態は `capture/src/service.ts` にある。状態を足したら、画面の仕様の「画面の見た目」にも同じ名前で足す
- ファイル名は `<画面>-<状態>-<端末>.png` で、画面の名前は `docs/specs/screen/` の文書の名前にそろえる
- 同じ環境なら同じ画像になるよう、見た目を固定している。ブラウザの版やフォントが違うと、文字の幅が変わって、折り返しの位置がずれることがある。差分が出たら、画面を変えたせいか、環境のせいかを分けてから載せる

## docs のサイト

`docs/` の文書は、`develop` と `integration/**` に入ると、`.github/workflows/docs-pages-deploy.yml` が `https://nagiyu.github.io/<リポジトリ名>/` に公開する。テンプレートの nagiyu-service-template 自体は、文書が雛形なので公開しない。手元で見るときは、`docs-site/` で依存を入れて開く。

```sh
cd docs-site
npm ci
npm run dev
```

文書は `docs/layout.json` の配置のどれかに置く。当たらない場所に置くと、PR の検査とサイトのビルドが落ちる。検査と公開の仕組みは `docs/specs/ci/docs.md` にある。

## ブランチとリリース

進め方は nagiyu-platform の [ブランチの規約](https://github.com/nagiyu/nagiyu-platform/blob/develop/docs/platform/rules/branching.md) のとおり。このリポジトリで違う点だけを書く。

<!-- 版を持つ package.json を書く -->
- 版は、`package.json` の `version` で持つ。`release/vX.Y.Z` の `X.Y.Z` はこの版にそろえる
- develop と `integration/**` に入ると dev へ、master に入ると prod へ、`.github/workflows/deploy.yml` がデプロイする
- dev へのデプロイは、nagiyu-workflows の [dev のロック](https://github.com/nagiyu/nagiyu-workflows/blob/develop/docs/dev-lock.md) で、ほかのブランチのデプロイと排他する。ロックの決まりは、nagiyu-platform の [ブランチの規約](https://github.com/nagiyu/nagiyu-platform/blob/develop/docs/platform/rules/branching.md) の「dev 環境」にある。ほかのブランチのロックで止まったときと、ロックを持ち越すときは、`deploy` を手で起動し、PR 番号と `hold` か `hold-only` を渡す
- テンプレートの nagiyu-service-template 自体は、版を持たず、`develop` だけを持つ。上の 2 つと「作ったら、`develop` から `master` を切る」は、テンプレートから作ったリポジトリでのこと

## ライセンス

MIT と Apache-2.0 のどちらかを選んで使える (`MIT OR Apache-2.0`)。

- [MIT License](./MIT_LICENSE)
- [Apache License 2.0](./Apache_LICENSE)
