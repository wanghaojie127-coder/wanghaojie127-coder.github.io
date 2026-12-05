# 王豪杰 Jerry · 个人网站

纯静态网站，无需安装任何依赖。

## 改内容
所有文字都在 `content.js`，用任意文本编辑器打开，只改引号里的文字。
以「待补充」开头的内容在网页上会显示为灰色虚线，写好后直接替换掉即可。
简历：把 PDF 放到 `resume.pdf`，然后把 content.js 里 `resume.href` 改成 `"resume.pdf"`。

## 本地预览
直接双击 `index.html` 即可。

## 问杰瑞
导航右侧的「问杰瑞」和首屏按钮会打开站内聊天。导航文字旁有一张问号贴纸，会慢慢呼吸；系统开启「减少动态效果」时贴纸保持静止。回复和追问在 `jerry/chat.js`，表情包在 `jerry/stickers/`。
把文件顶部的 `CHAT_ENDPOINT` 改成后端地址即可换成真实回复；留空时用本地演示回复。

## 发布
本仓库已开启 GitHub Pages：改完内容后 `git add -A && git commit -m "更新内容" && git push`，约 1 分钟后线上自动更新。
