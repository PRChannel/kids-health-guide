import { defineConfig } from 'astro/config';

// 自定义域名部署：https://kids.net487.com
// GitHub Pages 项目站绑定自定义域名后，域名根对应构建产物根，
// 因此 base 必须为 '/'（否则 CSS/图片路径带 /kids-health-guide 前缀会 404）。
// 域名与仓库根路径一一对应，访问 github.io 会自动跳转到自定义域名。

export default defineConfig({
  site: 'https://kids.net487.com',
  // base 留空：这样全站 `${base}/xxx` 拼成 '/xxx'，不会出现 '//xxx' 双斜杠。
  // Astro 要求 base 以 / 开头或为空，空值等价于站点根。
  base: '',
  output: 'static',
  markdown: {
    shikiConfig: {
      theme: 'github-light',
    },
  },
});
