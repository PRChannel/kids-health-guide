import { defineConfig } from 'astro/config';

// GitHub Pages 部署配置
// 仓库名固定为 kids-health-guide，线上地址形如 https://<用户名>.github.io/kids-health-guide/
// 用户名在 GitHub Actions 里从 GITHUB_REPOSITORY（owner/repo）自动推导，本地默认占位。
// 占位时页面会跳过 canonical / og:url，避免生成错误的绝对链接。
const REPO_NAME = 'kids-health-guide';
const repoOwner = (process.env.GITHUB_REPOSITORY || '').split('/')[0];
const USERNAME = process.env.GH_USERNAME || repoOwner || 'your-github-username';

export default defineConfig({
  site: `https://${USERNAME}.github.io`,
  base: `/${REPO_NAME}`,
  output: 'static',
  markdown: {
    shikiConfig: {
      theme: 'github-light',
    },
  },
});
