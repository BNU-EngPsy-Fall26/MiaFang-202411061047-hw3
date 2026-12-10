# 部署到 GitHub Pages（作业三 · ErgoMate）

> 加分项：把智能体部署成公开网页（+2 分）。约 10 分钟。

## 前置

- 一个 GitHub 账号
- 本地已装 Git

## 步骤

### 1. 建仓库

在 GitHub 上新建仓库，例如 `ergomate-engpsy-hw3`。
**注意**：作业模板里给的仓库名规范是 `bnu-engpsy-fall26`，如果你的组织有统一规范，以组织要求为准。

### 2. 推代码

在本地 `engpsy-agent` 的**上一层**目录（也就是包含 `engpsy-agent` 文件夹的地方）执行：

```bash
cd D:/学习/学习-工程心理学/作业三
git init
git add engpsy-agent
git commit -m "作业三：工程心理学学习智能体 ErgoMate"
git branch -M main
git remote add origin https://github.com/<你的用户名>/ergomate-engpsy-hw3.git
git push -u origin main
```

> **提交前检查**：
> - `config.js` 里只有项目码 `G6QR4M` 等公开信息，**没有任何密钥**；
> - `eval_v1.json` / `eval_v2.json` 含模型原始回答，如果不想公开可以只提交 `eval_v1.csv` / `eval_v2.csv`；
> - `资料/` 目录（课程 PDF）**不要提交**，那是受版权保护的课程材料。

### 3. 开 Pages

仓库 → **Settings** → **Pages** → Source 选 **Deploy from a branch** → Branch 选 **main**、目录选 **/ (root)** → Save。

等待 1–3 分钟，访问：
`https://<你的用户名>.github.io/ergomate-engpsy-hw3/engpsy-agent/`

> 注意路径：如果 Pages 根目录就是 `engpsy-agent` 的内容，访问
> `https://<你的用户名>.github.io/ergomate-engpsy-hw3/` 即可；
> 如果仓库根目录下还有一层 `engpsy-agent/`，就要带上这一层。

### 4. 验证

打开线上地址，逐项检查：

| 检查项 | 期望 |
|---|---|
| 首页三个任务入口 | 点击后跳到对话页并自动带入问题 |
| 知识库页 | 10 张卡 + 深挖技能全文，检索框可用 |
| 对话 | 能正常提问并收到回答（说明代理接口跨域可达） |
| 出处徽章 | 每条回答下方显示本次检索的知识卡 |
| 测试台 | 能跑题、能打标签、能导出 CSV |
| 浏览器控制台 | 无红色报错（尤其没有 CORS 错误） |

### 5. 填回 README

把链接填到 `README.md` 第一行：

```markdown
> 公开链接（GitHub Pages，加分项）：https://<你的用户名>.github.io/ergomate-engpsy-hw3/
```

并把 `index.html` 顶栏的导航也检查一遍（本地相对路径在 Pages 上同样有效）。

## 常见问题

**Q：线上打开能加载页面但发不出消息？**
A：多半是接口调用失败。看浏览器控制台的 Network 面板，`/api/hw3/chat` 请求的状态码。
若为 CORS 错误，说明课程代理没有放行 GitHub Pages 域名——这需要课程服务器侧调整，
可以在 README 里注明「线上部署受代理跨域策略限制，本地双击 index.html 功能完整」。

**Q：样式不生效？**
A：检查 `styles.css` 是否和 HTML 在同一层目录，路径大小写是否一致（GitHub Pages 区分大小写）。
本页全部使用相对路径，且路径中不含中文，不会触发编码问题。

**Q：想同时保留本地版和线上版？**
A：不需要。静态页面在本地和线上行为一致，`config.js` 里的 `LAB` 是绝对地址，两边都能用。
