# 100人会議 投票・集計システム

2会場での学生投票・企業評価・運営評価を扱う6画面と、Google Apps Script によるログ記録・集計です。
ローカル HTTP サーバーで `venue-a-student/` などを開くと、架空のチーム、企業、審査員で操作できます。デモ時の送信はセッションストレージに保存します。

テスト環境で集計まで試す場合は、新しいスプレッドシートに `spreadsheet-aggregator/Code.gs` を追加し `setupSheets` を実行して初期化します。
次に各 `gas-*/Code.gs` を別々の Apps Script プロジェクトに置き、スクリプト プロパティ `SPREADSHEET_ID` にテスト用シートの ID を設定します。Web アプリとしてデプロイし、対応する投票画面の `GAS_URL` にその URL を設定します。
