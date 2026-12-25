# alumnote-scheduler

複数の担当者の空き枠をまとめ、予約と担当割り当てを行うアプリです。

```sh
npm ci
cp .env.example .env.local
npm run dev
```

`/admin` が管理画面です。管理画面を使う場合は `.env.local` に自分で決めた `ADMIN_PASSWORD` を設定します。
初期データの担当者は架空のサンプルです。予約の空き枠検索と予定登録には、テスト用の Google Calendar アカウントとサービスアカウントの設定が必要です。メール送信にはテスト用の SMTP 設定を使います。
Redis を設定しない場合は、ローカルの `data/` が使用されます。
