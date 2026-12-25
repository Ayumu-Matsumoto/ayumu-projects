# Ayumu Projects

予約管理、イベント評価、会議運営のWebアプリ集です。

| プロジェクト | 内容 |
| --- | --- |
| [alumnote-scheduler](alumnote-scheduler/) | 担当者の空き枠検索と面談予約 |
| [alumnote-visit](alumnote-visit/) | 大学訪問と対面予約の管理 |
| [kaigi-bannin](kaigi-bannin/) | 会議タスクの担当や期限、完了状況の管理 |
| [risona-voting](risona-voting/) | 審査員評価・キーマン選出・学生投票の3画面 |
| [100kaigi-vote-system](100kaigi-vote-system/) | 2会場の投票・評価フォームとApps Script集計 |

各予約アプリの起動手順は、それぞれの README にあります。ほかのアプリは、リポジトリのルートから次のコマンドで確認できます。

```sh
python3 -m http.server 8080
```

- 会議タスク管理は `http://localhost:8080/kaigi-bannin/`。
- りそな投票は `http://localhost:8080/risona-voting/risona-student/`。
- 100人会議投票は `http://localhost:8080/100kaigi-vote-system/venue-a-student/`。

サンプルは架空のデータです。外部サービスと接続する場合は、それぞれのアプリにテスト環境の設定を追加してください。
