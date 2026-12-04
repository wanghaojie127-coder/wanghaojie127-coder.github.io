# 杰瑞

作品集站内的聊天面板。导航和首屏的「问杰瑞」会打开它。对外只称杰瑞。

老虎形象来自前公司的蛋蛋虎 IP，员工可以免费用。不要在页面上写成个人原创 IP，也不要让杰瑞自称蛋蛋虎。

## 回复从哪来

`chat.js` 顶部的 `CHAT_ENDPOINT` 留空时，用文件里的本地演示回复，面板会显示「本地预览」。改成后端地址（例如 `"/chat"`）后走真实接口：

```json
POST { "message": "用户这句话", "history": [{ "role": "user", "text": "..." }] }
```

```json
{ "text": "杰瑞的回复", "sticker": "think", "projects": ["workbench"], "cases": false }
```

`sticker`、`projects`、`cases` 都可以不传。也可以把 `[[sticker:id]]`、`[[project:workbench]]`、`[[cases]]` 写在 `text` 里，页面会去掉标签再显示。系统提示词在 `system-prompt.md`。

## 行为

六条常见问题贴在最近一条助手回复下面，左对齐气泡。用户一发消息，旧的问题就撤掉；新回复出来后再贴上。输入框上方不放问题条。

项目卡在新标签打开：

- `workbench` → https://haojiewang.com/#workbench
- `superlink` → https://haojiewang.com/#superlink
- `huozhong` → https://haojiewang.com/#huozhong
- `huoju` → https://haojiewang.com/#huoju
- `[[cases]]` → https://haojiewang.com/#cases

数字以 `chat.js` 和 `system-prompt.md` 为准。不写电话、微信或邮箱。
