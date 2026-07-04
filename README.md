# JSON 工具箱

`yuan-json-toolkit` 是 Yuan Tools 系列的 JSON 数据处理小工具，面向开发者、接口联调、配置整理、运营数据清洗等场景。工具提供 Web 静态版和 Windows 桌面版，所有数据默认在本地浏览器或本机 WebView 中处理，不上传到服务器。

## 核心功能

- JSON 格式化、压缩、校验和常见错误修复。
- 递归 Key 排序和结构树查看。
- JSONPath 路径查询。
- JSON 字符串转义与反转义。
- JSON 与 CSV 互转。
- JSON 与 YAML 互转。
- 根据示例 JSON 生成 TypeScript 类型。
- 两份 JSON 结构差异对比。
- 字符数、行数、对象数、数组数、最大深度等统计信息。

## 技术栈

- Svelte + TypeScript + Vite：共享 Web UI。
- Tauri v2 + Rust：Windows 桌面壳。
- Vitest：核心 JSON 处理逻辑测试。
- `jsonrepair`、`jsonpath-plus`、`yaml`：成熟 JSON 处理能力补充。

## 项目结构

```text
yuan-json-toolkit/
  src/
    App.svelte
    app.css
    lib/core/jsonTools.ts
  tests/
    jsonTools.test.ts
  src-tauri/
    Cargo.toml
    tauri.conf.json
    src/
  scripts/
    copy-web.ps1
    copy-win.ps1
  release/
    html/
    win/
```

## 常用命令

```powershell
npm install
npm run test
npm run build
npm run release:web
npm run release:win
```

## Release 规则

- Web 静态版输出到 `release/html`，并使用相对资源路径，适合部署到博客子路径。
- Windows 桌面版输出到 `release/win`。
- `README.md` 只保留在项目根目录，不复制到 release。
- `工具使用说明.md` 会复制到 `release/html` 和 `release/win`。
- Windows release EXE 已配置为 GUI 应用，发布构建不会显示终端窗口。

## 隐私说明

本工具不需要账号、不上传 JSON、不请求远程接口。Web 版和桌面版都在本地完成处理。用户导入的文件只会读取文本内容到当前页面，不会修改原文件。

## 已知限制

- CSV 转 JSON 当前按字符串处理单元格，不自动推断数字、布尔值和日期类型。
- JSON 对比以路径差异列表为主，不是代码编辑器级高亮视图。
- 大体积 JSON 已采用点击后处理的方式降低输入卡顿，后续可加入 Web Worker 和虚拟树视图继续优化。
