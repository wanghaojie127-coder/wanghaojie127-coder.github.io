# 王豪杰 Jerry · AI 产品经理

在仓库根目录运行以下命令预览 P1。

```sh
python3 build.py
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

在浏览器打开 http://127.0.0.1:8000/ 。离线查看首页也可打开 `dist/index.html`。

写作模块从 [data/posts.json](data/posts.json) 构建。填入已核验的微信公众号原文 `href` 后重新构建，即可在新标签页打开文章。空地址显示为待补。问杰瑞在本地匹配简历口径。

三个案例位于 `work/`，内嵌当前仓库的对应 Demo。共享曲线的调用方式见 [接口文档](shared/monitor/README.md)。新版截图、验收结果和 Grok 交接说明在 [evidence/p1](evidence/p1/)。
