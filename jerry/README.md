# 杰瑞

作品集站内的聊天面板。导航和首屏的「问杰瑞」会打开它。对外只称杰瑞。

老虎形象来自前公司的蛋蛋虎 IP，员工可以免费用。不要在页面上写成个人原创 IP，也不要让杰瑞自称蛋蛋虎。

## 回复从哪来

`chat.js` 顶部的 `CHAT_ENDPOINT` 留空时，用文件里的本地演示回复。改成后端地址（例如 `"/chat"`）后走真实接口：

```json
POST { "message": "用户这句话", "history": [{ "role": "user", "text": "..." }] }
```

```json
{ "text": "杰瑞的回复", "sticker": "think", "projects": ["hub"], "cases": false }
```

`sticker`、`projects`、`cases` 都可以不传。也可以把 `[[sticker:id]]`、`[[project:hub]]`、`[[cases]]` 写在 `text` 里，页面会去掉标签再显示。`workbench` 会当成 `hub`。系统提示词在 `system-prompt.md`。

## 行为

最近一条助手回复下面最多贴 2～3 个相关追问，左对齐气泡。这一轮已经问过的问题（点过，或输入里包含同一句）不再出现。相关的没用完就只显示剩下的，不另编问题，也不把问过的补回来。输入时或发送后先撤掉，新回复出来后再贴上。输入框上方不放问题条。

导航右侧的「问杰瑞」旁边有一张问号贴纸，慢慢缩放、轻轻变淡，大约 2.6 秒一轮。系统开了「减少动态效果」时贴纸静止。点贴纸或文字都会打开面板。页面上仍只称杰瑞。

项目卡在新标签打开：

- `hub` → https://haojiewang.com/#hub
- `workbench` → 与 hub 同一案例，https://haojiewang.com/#workbench
- `superlink` → https://haojiewang.com/#superlink
- `huozhong` → https://haojiewang.com/#huozhong
- `huoju` → https://haojiewang.com/#huoju
- `[[cases]]` → https://haojiewang.com/#cases

数字以 `chat.js` 和 `system-prompt.md` 为准。问到联系方式时只回复简历里的邮箱。
