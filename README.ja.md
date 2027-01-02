<img src="assets/logo.png" alt="大きな赤い懐中時計を見つめるウサギ" width="150" align="right">

# AI timeline

AI のプロダクト、その使われ方、セキュリティ上の出来事、エージェントの認証・認可の動きを日付付きで記録する年表。どの項目にも出典と、出典から写した引用が付いている。項目は毎週増える。

**サイト: <https://0-draft.github.io/ai-timeline/ja/>** ([English](https://0-draft.github.io/ai-timeline/))。README: [English](README.md)

サイトには、[AI エージェントの用途、開発元、国、価格の一覧](https://0-draft.github.io/ai-timeline/ja/agents/)（[JSON](https://0-draft.github.io/ai-timeline/data/agents.json)）、[買収、フォーク、組み込みの関係を示す相関図](https://0-draft.github.io/ai-timeline/ja/agents/map/)（[JSON](https://0-draft.github.io/ai-timeline/data/relations.json)）、[外部の調査とベンチマークで決めた年別のコーディングエージェントのランキング](https://0-draft.github.io/ai-timeline/ja/rankings/)（[JSON](https://0-draft.github.io/ai-timeline/data/rankings.json)）、[リモート MCP サーバー、OAuth、DCR、CIMD に対応している AI クライアントの表](https://0-draft.github.io/ai-timeline/ja/matrix/)、[公表された数字のページ](https://0-draft.github.io/ai-timeline/ja/numbers/)、週ごとのページもある。全項目は [JSON](https://0-draft.github.io/ai-timeline/data/events.json)、[CSV](https://0-draft.github.io/ai-timeline/data/events.csv)、[Atom フィード](https://0-draft.github.io/ai-timeline/ja/feed.xml)で取れる。

## トラック

| トラック   | 入れるもの                                                                 |
| ---------- | -------------------------------------------------------------------------- |
| agent-auth | MCP の認可、A2A、エージェントに関する IETF と OpenID の仕様、各社の ID 製品 |
| products   | アシスタントやエージェントにできることを変えたモデルと製品のリリース       |
| usage      | 公開された調査と利用レポート                                               |
| security   | AI 製品とエージェントまわりのインシデント、CVE、研究、対策                 |

## 項目の確認

毎週の項目は、`data/sources.yaml` のフィードをもとに Claude が下書きする。引用が出典のページにない項目はスクリプトが捨て、残りは人が出典を読んでからマージする。すべての引用を毎週日曜に確認し直す。

ワークフロー、必要なシークレット、毎週・四半期ごとに人がやることは [docs/upkeep.md](docs/upkeep.md)（英語）にある。

## ローカルで動かす

```bash
npm ci
npm run validate          # data/ のスキーマ確認
npm run build             # validate のあと dist/ に静的ビルド
npm run preview           # dist/ を /ai-timeline/ で配信
node scripts/verify.ts    # すべての出典を取りにいって引用を確認
```

## 追加と訂正

項目の足し方は [docs/entries.md](docs/entries.md)（英語）にある。日付、引用、要約の誤りは、出典を添えて [issue](https://github.com/0-draft/ai-timeline/issues) で知らせてほしい。

## ライセンス

[MIT](LICENSE)
