# SkinAge Lab

皮肤微生物年龄预测的 SolidJS 前端演示。可用合成样本或本地丰度表跑通导入、样本选择、模拟预测和结果导出。数据及记录留在当前浏览器页面。

## 本地运行

使用 Node.js 22.12+ 或 24+。

```bash
npm install
npm run dev
```

生产构建使用 `npm run build`，输出到 `dist/`，可通过 `npm run preview` 本地检查。

## Vercel Preview

在公司的 Vercel 团队中导入私有仓库 `Turing-Biotech/skin_age`，从开发分支创建 Preview。仓库配置使用 Vite，构建命令为 `npm run build`，输出目录为 `dist`。演示无需环境变量。

预测逻辑位于 `prediction.js`。将来接入模型服务时，可在这里接收所选样本特征并适配返回结果。
