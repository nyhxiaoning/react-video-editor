<p align="center">
  <a href="https://github.com/openvideodev/openvideo">
    <img width="150px" height="150px" src="https://cdn.scenify.io/openvideo-logo.png"/>
  </a>
</p>
<h1 align="center">OpenVideo Editor</h1>

<p align="center">A lightweight, high-performance, client-side web video editor. It serves as a showcase for the OpenVideo engine and a starter kit for building video-editing SaaS applications.</p>

<p align="center">
    <a href="https://openvideo.dev/">Website</a>
    ·
    <a href="https://discord.gg/SCfMrQx8kr">Discord</a>
    ·
    <a href="https://docs.openvideo.dev">Docs</a>
</p>

<p align="center">
    <a href="https://github.com/openvideodev/openvideo">
        <img src="https://cdn.scenify.io/openpreview1.png" alt="OpenVideo Preview" />
    </a>
</p>

---

## Key Features

- **Client-Side Rendering**: Hardware-accelerated rendering and exporting using WebCodecs and PixiJS v8 via `@openvideo/engine-pixi`.
- **Multi-Track Timeline**: Layered editing for video, audio, and images with drag-and-drop, splitting, trimming, and snapping.
- **Interactive Canvas**: Real-time viewport preview supporting drag, resize, rotate, and layer re-ordering.
- **Asset Management**: Local and cloud storage (e.g., Cloudflare R2, AWS S3) for media uploads.
- **Effects & Transitions**: Custom shader-based transitions and effects applied between clips.
- **Local Exporting**: Direct timeline rendering into MP4 files using browser APIs with zero server rendering costs.
- **Modern UI/UX**: Dark-mode interface built with Tailwind CSS v4, Radix UI, and Framer Motion.


---

## Tech Stack

| Component | Technology |
| :--- | :--- |
| **Framework** | Next.js 15 (App Router) |
| **Rendering** | PixiJS v8 via `@openvideo/engine-pixi` |
| **Timeline & Core** | `@openvideo/core`, `@openvideo/timeline` |
| **State** | Zustand |
| **Styling** | Tailwind CSS v4 |
| **UI & Animation** | Radix UI, shadcn/ui, Framer Motion |

---

## Getting Started

### 1. Installation

Install dependencies from the monorepo root or directly in this directory:

```bash
# From the monorepo root
pnpm install

# Or within this directory (standalone)
npm install
```

### 2. Environment Setup

Copy `.env.sample` to `.env` and configure the required keys:

```bash
cp .env.sample .env
```

| Variable | Description |
| :--- | :--- |
| `R2_*` | Cloudflare R2 / S3 credentials and public CDN domain for asset uploads. |
| `DEEPGRAM_API_KEY` | API key for audio and video transcription. |
| `PEXELS_API_KEY` | API key for the stock media library. |


### 3. Run the Development Server

```bash
pnpm dev
# or
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Motion Studio 动效工作台

从左上角菜单选择 **Motion Studio · 动效工作台**，或在开发服务中打开 [/motion](http://localhost:3000/motion)。首次打开会载入 [Orbital studies 示例](motion/demo.json)。

| 操作 | 使用方式 |
| --- | --- |
| 图层与舞台 | 在左栏添加矩形、圆形或文字。在舞台上拖动定位，方向键每次移动 1 像素。右栏可修改 ID、位置、尺寸、颜色和文字样式。 |
| 动效 | 点击「新建动效」或选中时间轴上的色块。在右栏选择目标、缓动与动画属性，填写起止值。多目标按勾选顺序编号，可设置首个、末尾或中心错峰。 |
| 时间轴 | 拖动色块平移，拖动右边缘改变时长。拖动播放头或点击标尺定位，空格播放或暂停。 |
| 编辑记录 | 顶栏提供撤销、重做，也可使用 Ctrl/Cmd + Z 与 Ctrl/Cmd + Shift + Z。记录保留在当前页面会话中。 |
| 文件 | 「导出 → 项目 JSON」保存可编辑项目，「导入」重新打开。「Remotion TSX」生成独立组件。时间值均为毫秒。 |

同一图层同一属性的两段动画可以首尾相接。时间重叠、重复 ID 或无效目标会显示在顶部，画面保留最近一次有效编辑。预览与导出均在首段前使用起始值，在两段之间保持上一段的结束值。总时长自动覆盖最后一个错峰目标。

### 细调关键帧与查看 Anime.js 源码

选中时间轴上的动效条，在右侧展开某个属性的「关键帧与缓动」。点击百分比可将播放头定位到第一个目标的对应时刻。用「＋」在下一段中间插入关键帧，拖动滑杆调节数值与时间，也可以输入精确数值。曲线显示该属性在整段动效中的变化。属性缓动默认继承动效设置，中间关键帧可覆盖进入该帧的缓动。

打开舞台上方的「实时源码」，可直接修改所选动效或全部动效的参数。支持 JavaScript 对象字面量中的注释、单引号及末尾逗号。合法修改即时同步舞台、时间轴和检查器；语法错误或时间冲突时会保留草稿和上一版有效预览。「完整模块」支持修改 `export const project` 中的项目数据。复制按钮复制当前视图，下载按钮保存可运行的完整 `animation.mjs`。在安装了 `animejs@4` 的前端工程中使用：

```js
import { mountMotion } from "./animation.mjs";

const motion = mountMotion(document.querySelector("#stage"));
motion.play();
// motion.seek(500) 定位到 500 毫秒
// motion.dispose() 在卸载时清理时间线和舞台
```

### 导出视频

在仓库根目录安装一次本地渲染依赖，再在本机工作台选择 **导出 → 视频 MP4**。渲染使用本机 Node 和 Chromium，完成后由浏览器下载。

```bash
npm ci --prefix remotion-project
```

也可通过命令行编译任意项目、逐帧预览并渲染。同一份输入在页面与 CLI 会生成相同的组件。示例命令从仓库根目录执行。

```bash
node motion/cli.mjs motion/demo.json remotion-project/src/Video.tsx
npm --prefix remotion-project run check
npm --prefix remotion-project run studio
# 在另一终端渲染到 remotion-project/out/motion.mp4
npm --prefix remotion-project run render
```

浏览器端的 MP4 导出入口使用 localhost 或 127.0.0.1。远程使用时可下载 TSX，在本机替换渲染模板的 `src/Video.tsx` 后运行渲染命令。可用 `REMOTION_BROWSER_EXECUTABLE` 指定 Chrome/Chromium 路径。macOS 默认使用已安装的 Google Chrome，其他环境使用 Remotion 管理的浏览器。

核心和预览的回归测试可在根目录运行 `node --test motion/core.test.mjs`。

## License & Commercial Usage

OpenVideo is available under a dual-license model:

- **Free License**: Free for individuals, non-profits, and organizations with up to 3 employees.
- **Company License**: Required for organizations with more than 3 employees.


For commercial licensing, custom integrations, or enterprise support, contact us at [cloud@openvideo.dev](mailto:cloud@openvideo.dev).
