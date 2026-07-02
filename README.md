# katespec

サービスの仕様を JSON で書き、ブラウザで閲覧するツール。  
1 サービス = 1 つの JSON ファイル。バリデーションとホットリロード付きビューアが付属する。

## Quickstart

### 1. インストール

```bash
npm install -g katespec
```

### 2. ディレクトリを作る

```
your-project/
├── katespec.config.json   ← サービス一覧
└── services/
    ├── user_service.json
    └── order_service.json
```

### 3. `katespec.config.json` を書く

ルートに `katespec.config.json` を置く。  
キー → サービス JSON への相対パス（設定ファイルからの相対）。

```json
{
  "user_service":  "./services/user_service.json",
  "order_service": "./services/order_service.json"
}
```

キーの文字種: `^[A-Za-z_][A-Za-z0-9_]*$`（英字始まり・英数字 / アンダーバー、大文字小文字は区別しない）。

### 4. `services/` にサービス JSON を書く

```json
{
  "title": "user-service",
  "summary": "ユーザーの登録・認証を担うサービス。",
  "applications": [
    {
      "name": "user-api",
      "summary": "ユーザーの登録・取得を行う REST API。",
      "handlers": {
        "signup": {
          "driveType": "request",
          "apiStyle": "rest",
          "title": "ユーザー登録",
          "summary": "メール・パスワードでアカウントを作成する。",
          "path": "/v1/users",
          "method": "POST",
          "request": { "email": "string", "password": "string", "name": "string" },
          "response": {
            "201": { "user_id": "int64", "created_at": "time" },
            "409": { "message": "string" }
          }
        }
      }
    }
  ]
}
```

### 5. 起動

```bash
katespec ./katespec.config.json
```

ブラウザで `http://localhost:5000` を開くとビューアが表示される。

```bash
katespec ./katespec.config.json --port 3000   # ポート指定
```

`--port` は省略可。指定ポートが埋まっていれば自動で次のポートを使う。

---

## スキーマ JSON の形式

### トップレベル

| フィールド | 型 | 内容 |
| --- | --- | --- |
| `title` | string | スキーマ名 |
| `summary` | string | 概要 |
| `applications` | array | サービス（デプロイ単位）の配列 |

### application

| フィールド | 型 | 内容 |
| --- | --- | --- |
| `name` | string | サービス名 |
| `summary` | string | 概要 |
| `handlers` | object | `id` をキーにした連想配列（キー = id はアプリ内で一意） |

### handler — `driveType` による種類

| driveType | 用途 | 固有フィールド |
| --- | --- | --- |
| `request` | REST / GraphQL / gRPC | `apiStyle`, `path`, `method`（REST）/ `operation`, `document`（GraphQL）/ `service`, `rpc`, `streaming`（gRPC） |
| `message` | キュー / トピック消費 | `transport`（`sqs` \| `kafka`）, `message` |
| `cron` | スケジュール実行 | `cron`（cron 式） |
| `interval` | 周期実行 | `intervalMs` |

すべての handler で `title`・`summary` は共通。

### 値の型

Go の組み込み型名を使う: `string` / `int64` / `bool` / `time` / `any` など。  
ネストはオブジェクトで、配列は要素 1 個の配列で表す（例: `["int64"]`、`[{ "sku": "string" }]`）。

詳細は [`schema.schema.json`](./schema.schema.json) を参照。

---

## サンプル

[`examples/`](./examples/) に `user_service.json` と `order_service.json` を収録している。

```bash
git clone https://github.com/katedegree99/katespec.git
cd katespec
npm install
npm run serve:example
```
