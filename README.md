# 儿童健康家庭指南

面向家长的儿童常见呼吸道健康科普网站：帮助家长在家识别、处理病毒性感冒、细菌性感冒、肺炎、支气管炎、鼻炎，并掌握用药安全与就医时机。

> ⚠️ 本站内容仅供健康科普参考，不能替代医生诊断与治疗。

## 技术栈

- [Astro](https://astro.build) 静态站点生成器
- 内容用 Markdown（content collections），新增病种只需加一个 `.md` 文件
- 无后端，直接部署到 GitHub Pages

## 本地开发

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # 构建到 dist/
npm run preview  # 预览构建结果
```

## 目录结构

```
src/
├─ content/diseases/*.md     # 疾病专题内容（新增病种在这里加文件）
├─ content.config.ts         # 内容集合 schema
├─ scripts/triage.ts         # 分诊问卷题目与判断逻辑
├─ components/
│  ├─ TriageWizard.astro     # 交互式分诊向导
│  ├─ DiseaseCard.astro      # 疾病卡片
│  ├─ ThroatGallery.astro    # 咽喉对照图
│  └─ LungSounds.astro       # 肺部听诊音播放器
├─ layouts/BaseLayout.astro
├─ styles/global.css
└─ pages/
   ├─ index.astro            # 首页（症状优先入口）
   ├─ triage.astro           # 快速分诊
   ├─ diseases/              # 疾病百科 + 动态详情页
   ├─ medication.astro       # 用药安全
   ├─ doctor-guide.astro     # 就医指南
   └─ about.astro            # 关于与免责声明
public/
├─ images/throat/            # 咽喉示意图（normal/viral/bacterial/herpangina.png）
├─ audio/                    # 肺部听诊音（见下方素材说明）
└─ favicon.svg
```

## 新增一个病种

1. 在 `src/content/diseases/` 新建 `xxx.md`，按现有文件的 frontmatter 字段填写（`title`、`shortTitle`、`icon`、`category`、`summary`、`tone`、`duration`、`order`）。
2. 正文统一结构：`## 这是什么` → `## 怎么识别` → `## 家庭怎么护理` → `## 用药要点` → `## 什么时候必须就医`。
3. 如需在该页显示咽喉图或听诊音，在 `src/pages/diseases/[slug].astro` 的 `showThroat` / `showLung` 判断中加入该 `id`。
4. 把新病种纳入 `src/scripts/triage.ts` 的 `DIRECTIONS` 和 `evaluate()` 判断分支。

## 肺部听诊音素材（待补充）

音频播放器已做好，放入文件即自动生效，无需改代码。把下列文件放到 `public/audio/`：

| 文件名 | 内容 | 建议规格 |
| --- | --- | --- |
| `normal.mp3` | 正常肺泡呼吸音 | 8–15 秒、清晰无底噪 |
| `rales.mp3` | 湿啰音（水泡音） | 细湿啰音示例 |
| `wheeze.mp3` | 哮鸣音 | 呼气相明显 |
| `rhonchi.mp3` | 干啰音（痰鸣音） | 低调痰鸣 |

文件缺失时，页面会显示"素材待补充"提示，不影响其它功能。

**合法公开音源方向**：医学教学开放库、医院/医学院官网教学资源、标注 CC 授权的音源网站。收集时留意授权与署名要求，商用前确认许可。

## 部署到 GitHub Pages

部署已配置为**推送即自动上线**，无需手动填用户名。工作流在 `.github/workflows/deploy.yml`，`astro.config.mjs` 会从 Actions 的 `GITHUB_REPOSITORY` 自动推导站点地址。

1. 在 GitHub 新建仓库，名字填 **`kids-health-guide`**（必须与 `astro.config.mjs` 的 `REPO_NAME` 一致，否则站内链接会失效）。保持默认 Public。
   - 如果想用别的仓库名，同步改 `astro.config.mjs` 里的 `REPO_NAME`，以及 `base: '/<新仓库名>'`。
2. 推送代码（本地仓库已初始化好，只需加远程并推送）：
   ```bash
   git remote add origin https://github.com/<你的用户名>/kids-health-guide.git
   git push -u origin main
   ```
3. 在仓库 **Settings → Pages → Build and deployment**，把 **Source** 选成 **GitHub Actions**。
4. 推送后打开 **Actions** 标签，等 `Deploy to GitHub Pages` 跑完（几分钟），访问地址：
   `https://<你的用户名>.github.io/kids-health-guide/`

> 之后每次 `git push` 到 `main` 都会自动重新构建部署。`public/.nojekyll` 已就位，保证 Astro 的 `_astro/` 静态资源不被 Pages 忽略。

## 免责声明

本站内容整理自公开的儿科健康科普常识，面向大众做通俗化表达，可能存在信息滞后或个体差异。不构成医疗建议，不替代执业医师的诊断和治疗。紧急情况请拨打 120。
