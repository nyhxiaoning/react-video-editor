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

## 版本记录与迭代规划

[漫画工作台功能架构与发布规划（讨论稿）](docs/comics/README.md) · [未发布](#未发布) · [开发历史](#已提交的开发历史) · [后续计划](#后续迭代候选) · [暂缓事项](#暂缓事项) · [迭代模板](#迭代记录模板) · [启动项目](#getting-started) · [动效工作台使用说明](#motion-studio-动效工作台)

**2026-12-27 盘点** · [动效工作台](http://localhost:3000/motion) · [动物表情制作器](http://localhost:3000/motion/animals) · [漫画工作台](http://localhost:3000/motion/comics)

[package.json](package.json) 当前版本为 `0.1.6`。[CHANGELOG.md](CHANGELOG.md) 保留 OpenVideo 的包版本与依赖变更。本节按功能记录产品迭代，日期采用北京时间。盘点时没有 Git 发布标签，历史用提交号定位，未发布功能不预分配版本号。

### 未发布

以下内容已在当前工作区实现，尚未包含在 `49b1bc2` 中。仅检出该提交无法使用这些新增功能。

| 模块 | 本轮变化 | 使用入口与验证重点 |
| --- | --- | --- |
| 编排画布 | 左侧积木栏和底部预览可拖动调整大小。支持全屏、滚轮缩放、空格拖动平移、小地图点击和拖动定位。 | [编排画布](src/app/motion/flow-board.jsx) · 缩放和平移后，小地图可视框与主画布保持同步。 |
| 动作编排与时间轴 | 新动作可顺接已有动作或并行播放。支持拖动排序、设置开始时间和时长、并行分轨、时间吸附和实时预览。可切换当前节点与全部节点，展开重复播放并单独修改某一次。 | [动作时间轴](src/app/motion/action-timeline.jsx) · 在原动作后添加「上浮入场」，检查原动作仍播放。只改第二次播放，检查第一次不变。 |
| 漫画工作台 · 多气泡对白（2026-12-28） | 每格可选静态展示、逐句播放（默认）或累积对白。多人台词自动分栏，点击序号定位，拖动气泡、四角和橙色尾点分别调整位置、大小与指向。 | [对白布局](src/app/motion/comics/composition.mjs) · 静态长图每格一幅，累积模式双列图保留完整对话，长图按句展开。[回归测试](motion/comic-dialogue.test.mjs) |
| 漫画工作台 · 粘贴置顶（2026-12-28） | 复制或剪切后粘贴，角色、物件、旁白、自由文字和整组气泡自动置顶，其他图层相对顺序保持不变。 | [图层顺序](src/app/motion/comics/clipboard.mjs) · 在目标格连续粘贴，检查最新对象排在图层面板第一行，撤销后还原原顺序。 |
| 漫画工作台 · 跨格剪贴板（2026-12-28） | 用 ⌘ 或 Ctrl 配合 C、X、V 复制、剪切、粘贴选中对象，Z 撤销，Shift + Z 或 Y 重做。可跨格、跨篇复用角色、物件、自由文字、旁白和气泡。 | [剪贴板](src/app/motion/comics/clipboard.mjs) · 选中整组气泡会复制台词及时间，选中对白文字会粘贴成自由文字。切换目标格后粘贴。剪贴板仅在当前工作台页面有效，输入框沿用系统快捷键。 |
| 漫画工作台 · 删除选中对象（2026-12-28） | 选中当前格角色、物件、自由文字、旁白或气泡后，按 Delete / Backspace，或使用画布上方的垃圾桶。删除整组气泡会移除当前台词，选中对白文字或只剩一句时清空文字并保留时长。 | [删除规则](src/app/motion/comics/delete-selection.mjs) · 前两个角色移出画面后可重新显示，每格保留至少一个出场角色。输入、弹窗、拖动和锁定或隐藏的图层受保护。支持撤销与重做。 |
| 漫画风格与四格样例（2026-12-27） | 经典漫画之外新增热血爆发、职场冷幽默、云端梦境、复古波普、手账日常。画面面板可单格切换或统一整话，沿用已有角色、动作、对白和场景。新增《最后一圈》《五分钟短会》《云朵失物处》模板。 | [画风选择](src/app/motion/comics/style-picker.jsx) · 新增格与手动续篇继承来源格风格。选择风格默认背景查看完整布景。检查双列、长图和动效项目。 |
| 四格漫画与连载 | 默认四格，支持增删、复制、排序及扩展多格。管理系列、篇章和分镜，可沿用末格人物、布局和背景续写下一话。提供日常、笑话等模板。 | [漫画工作台](src/app/motion/comics/studio.jsx) · 新增第五格并创建下一话，检查上一话仍可独立修改。 |
| 漫画画布与对白 | 多角色出场，支持照片和自定义人物、姿势库、图层顺序、显隐、拖动缩放与吸附。可编辑旁白、说话人、每句时长、气泡样式和尾部指向。 | [画布编辑](src/app/motion/comics/canvas-editor.jsx) · 调整图层顺序后核对对白归属。双列漫画每格选一句，长图按台词顺序排版。 |
| 漫画大头小人 | 支持本地人脸与头发轮廓提取、手动取景、五官夸张、表情和造型系列。支持眨眼、口型、点头、摇头、手脚动作及对白联动。可另选 AI 重绘。 | [大头人物面板](src/app/motion/portrait-panel.jsx) · 识别不可用时切换手动取景，预览说话与静默片段。 |
| 大头小人 · 手动修边（2026-12-27） | 上传后在「本地大头贴 → 手动修边」擦除背景、衣领或发丝，支持补回、1–3 倍放大、平移、柔化、白色描边与头颈衔接。保留 PNG 和 WebP 透明区域。 | [头部修边](src/app/motion/portrait-refine.jsx) · 松手后检查合成，切换标签保留最近 12 步笔画。点击「完成修边」返回造型，关闭制作器前请下载或收藏成品。 |
| 大头小人 · 五官与轮廓精修（2026-12-27） | 「五官表情」中先校准双眼、双眉和嘴巴，再拖动五官或用方向键微调。动作口型与眨眼跟随位置。「头发轮廓」可补回、擦除、调节柔化、撤销笔画与还原。 | [精修工具](src/app/motion/portrait-refine.jsx) · 识别失败时可按当前取景建立手动轮廓。补回范围限于编辑区保留的原图。收藏保存分层成品，关闭后不保留精修草稿。 |
| 大头小人 · 体型、职业与表情包（2026-12-27） | 经典、男性、女性、儿童、老人体型可与 20 套造型自由搭配。新增老师、消防员、摄影师、飞行员、咖啡师。表情包一次绘制开心、无语、震惊、委屈、生气、眨眼。 | [表情包](src/app/motion/portrait-stickers.jsx) · 本地模式选择「表情包」，单张保存 768 × 768 透明 PNG 或下载六张 ZIP。 |
| 大头小人 · 风格与选帧（2026-12-27） | 本地造型新增柔彩、经典、浓墨、网点，拖动分界线查看同一取景的原色及漫画效果。动作支持暂停、定位、按 GIF 采样点前后逐帧和当前帧 PNG 下载。 | [大头人物面板](src/app/motion/portrait-panel.jsx) · 对比线只在预览显示。暂停后下载 PNG 保留当前动作，下载 GIF 仍输出整段试读。 |
| CHAR-05 · 换头手动修边（2026-12-27） | 人物和动物上传头像后可擦除多余背景、发丝与衣领，支持补回、柔边、1–3 倍放大、平移、原图参考、撤销和重做。笔画跟随照片取景，保留原图及头部定位。 | [手动修边](src/app/motion/comics/head-eraser.jsx) · 在角色工坊点「手动修边」，松手查看合成，完成后应用到角色或收藏头像。系列备份包含已使用头像的原图和笔画。 |
| CHAR-04 · 头像漫画化（2026-12-27） | 换头后默认使用柔漫，可切换原照、彩漫或网点，微调漫画感、墨线、融色与网点。普通照片使用脸形裁切，透明贴图保留轮廓。人物按肤色、动物按毛色协调色调。 | [头像处理](src/app/motion/head-comic.mjs) · 在「照片取景」中放大、平移，让下巴贴近轮廓下缘。调整后可更新收藏。旧头像保留原效果，脸形裁切使用固定轮廓。 |
| CHAR-03 · 角色换头（2026-12-27） | 4 类人物和 12 种动物支持上传 PNG、JPG、WebP 头像，按原图或圆形显示，可调大小和位置，收藏后可跨角色复用。头像随头部运动，贴图本身的五官保持静态。 | [角色工坊 → 替换头部](src/app/motion/comics/head-tools.jsx) · 使用「恢复原头」恢复原造型或原绑定，点击「应用到当前角色」写入分镜。系列备份含使用中的头像完整图片。 |
| CHAR-02 · 人物造型与宠物品种（2026-12-27） | 男性、女性、小孩、老人各 4 套造型。可混搭 5 种脸型、7 种发型、5 种体型、6 种上衣及下装、鞋、配饰、胡须。猫狗各有 5 种品种外观，支持 6 种常用毛色、自选颜色及恢复品种原色。 | [造型预设](src/app/motion/comics/roles.mjs) · [品种与毛色](src/app/motion/animals/breeds.mjs) · 切换同类造型时保留姓名、肤色、动作、贴图与骨骼校准。自选毛色可跨品种保留，点击「品种原色」恢复默认。 |
| CHAR-01 · 角色工坊（2026-12-27） | 原人物工坊升级为角色工坊。首屏提供男性、女性、小孩、老人、小猫和小狗。四种人物共用 14 个部件与骨骼动作，切换预设可沿用动作、照片部件和关节校准。猫狗使用动物表情与姿势系统，另有 10 种扩展动物。 | [角色 → 角色工坊](src/app/motion/comics/workshop.jsx) · 修改名字与外观，选择「新增出场」或「应用到当前角色」。收藏后可在角色库跨格使用。 |
| SCENE-02 · 场景物件（2026-12-27） | 内置盆栽、书桌、台灯、咖啡杯、礼物盒、云朵，也支持上传 PNG、JPG 或 WebP。物件使用独立图层，不参与对白。 | [角色工坊 → 场景物件](src/app/motion/comics/object-editor.jsx) · 加入后可拖动、缩放、排序、锁定、隐藏或删除。系列备份包含物件图片。背景照片柔化仍列在 SCENE-01。 |
| 人物骨骼与资产库 | 非 AI 组合脸型、发型、服装、配饰、配色与身形。拖动关节编辑姿势，支持镜像、撤销、复制帧、首尾循环或停在末帧。人物和动作可分别收藏、跨角色复用。 | [角色 → 角色工坊](src/app/motion/comics/workshop.jsx) · 每个动作最多 16 个姿势帧，均分一格时长。更换外观时保留动作。 |
| 照片部件与骨骼绑定 | 支持 PNG、JPG、WebP。可用整图或从一张图多次圈选，精修轮廓，设置旋转中心、方向和缩放。14 个部件可独立替换，肩髋位置和左右骨段长度可分别调整。 | [上传素材 · 绑定骨骼](src/app/motion/comics/binding-editor.jsx) · 手动绑定后试播收藏动作，检查手腕、脚踝与贴图衔接。 |
| AI 漫画助手（可选） | 故事、日常或笑话拆成四格，匹配人物、场景、对白、表情和动作。支持单格重写、锁定人物与场景、参考系列设定和前情续写。 | [AI 四格编剧](src/app/motion/comics/ai-comic.jsx) · 确认前预览草稿，单格替换保留其他格。手动创作和骨骼绑定无需模型服务。 |
| 保存与交付 | 系列支持备份、导入，漫画可导出双列图、长图和动效项目 JSON，也可整篇送到 Motion Studio 细调轨道并导出 MP4。 | [分镜转换](src/app/motion/comics/story.mjs) · 导入备份后检查照片、动作和对白，再核对制作台中的独立部件图层。 |

**数据边界**　浏览器本地保存漫画草稿与收藏，照片素材存入 IndexedDB。系列备份包含该系列使用的素材，**包括圈选前的完整图片**。分享备份前请检查原图内容。独立收藏的未使用人物和动作不随系列备份迁移。动效项目 JSON 用于继续编辑动画，保留系列和篇章结构请使用「备份系列」。

**验证记录**　2026-12-27 运行 `node --test motion/*.test.mjs`，100 项通过。角色工坊迭代已通过 `pnpm run build`，并在浏览器中验证上传、圈选精修、关节校准、试播、收藏复用、刷新、备份恢复及送到制作台。该记录不覆盖所有模型服务或全部视频渲染场景。

### 已提交的开发历史

按提交时间倒序排列。相同日期用提交号区分，运行 `git show --stat <提交号>` 可查看对应文件清单。

| 日期 | 提交 | 功能里程碑 |
| --- | --- | --- |
| 2026-12-25 | `49b1bc2` | 可视化编排增加磁吸拼接、嵌套容器、执行路径高亮、实时断点、案例模板和底部预览。头像贴图增加原图裁剪选项，明确「保留五官 · 叠加贴图」的效果。 |
| 2026-12-25 | `d63b4b1` | 补充[积木编排使用流程](积木编排使用流程说明.md)和[积木编排功能控制指南](积木编排功能控制指南.md)，记录配置方法与综合案例。 |
| 2026-12-25 | `57e4b7b` | 模组与图片建模。基础图形组合、模组分类和装配，细化齿轮、活塞、涡轮等机械结构及运动。支持本地提取轮廓、手选运动部件和可选 AI 识别。 |
| 2026-12-25 | `57e4b7b` | 动物系列。加入虎斑猫短动画、写实动物、表情与姿态编辑、整头替换与保留五官的贴图覆盖、表情册、GIF 和八格对照图导出，可加入动效制作台。 |
| 2026-12-25 | `57e4b7b` | 动画积木。支持触发与联动、顺序、并行与等待全部完成、条件、变量、循环、可折叠及可收藏的子流程、状态机、事件广播、调试与生成时间轴。 |
| 2026-12-24 | `4c636aa` | 增加飞机、自行车、书桌、发动机、摩托车等项目模板和 AI 动效生成入口。 |
| 2026-12-24 | `8bb4eee` | 建立 Motion Studio。提供图形与文字图层、舞台、时间轴、属性与关键帧、错峰、可编辑 Anime.js 源码、项目校验和 JSON、Remotion TSX、MP4 导出流程。 |
| 2026-06-30 | `9a8c529` | 迁移至 OpenVideo，沿用视频编辑器的多轨时间轴、画布、媒体素材和本地导出能力。 |

[核心需求功能文档](核心需求功能文档说明.md) 保留早期设计、范围和验收标准。文末 M1–M5 的状态为撰写当时的快照，当前进度以本页及对应提交为准。

### 后续迭代候选

以下优先顺序供排期讨论，尚未承诺版本或交付日期。

| 编号 | 方向 | 建议范围与验收条件 |
| --- | --- | --- |
| LIB-01 | 人物与动作库单独备份 | 可选择导出人物、绑定素材和动作。在空浏览器中导入后，不依赖原漫画即可给新角色套用动作。同名资产由用户选择保留或替换。 |
| RIG-01 | 减少重复绑定 | 支持左右部件镜像复制、对称校准和局部重置。复制左臂后单独修改右臂，左臂与已收藏人物保持不变。 |
| COMIC-01 | 连载复用 | 收藏常用分镜构图，按需沿用人物、背景、气泡位置和镜头。新一话改动后，旧话的画面与对白不变。 |
| QA-01 | 导出一致性回归 | 固定一篇含照片角色、重复动作和并行分支的示例，比较关键时刻的分镜预览、制作台和渲染帧，覆盖旧项目导入。 |

### 暂缓事项

以下需求先保留，当前不开发。决定启动时沿用编号移入迭代计划，补充目标版本和验收结果。

#### SCENE-01 · 真实场景上传与背景柔化

- **创作目标**　日常漫画可使用自己拍的房间、街道或办公室。读者能认出地点，视线优先落在人物和对白上。当前漫画背景使用内置场景和配色。
- **建议操作**　在「画面 → 场景背景」上传照片，拖动取景、缩放和裁切。提供原图、轻柔、明显虚化三档及连续模糊滑杆，可选降低饱和度、压暗背景或叠加浅色蒙版。支持一键还原、单格应用和跨格复用。
- **实现约束**　优先使用本地 Canvas 处理，保留原图与参数，只处理背景层。先缓存处理结果，避免每个动画帧重复模糊。
- **启动与验收**　需要在多格反复使用真实地点时优先评估。用一张杂物较多的房间照片测试，柔化后仍能辨认门窗与家具轮廓，人物、文字和气泡边缘清晰。备份恢复、长图和视频沿用同一取景与滤镜。

### 迭代记录模板

1. 提出需求时分配稳定编号，写明使用场景、范围和可验证结果。暂缓时记录重新评估条件。
2. 开始开发时将条目移入「未发布」，标注「进行中」。实现后补充实际入口、兼容性和验证结果，标注「已实现」。
3. 正式发布时把本次交付的条目移至「已提交的开发历史」顶部，使用真实版本号、发布日期和提交号或标签。未交付条目继续保留，后续修复另记一条。

复制以下模板填写，未执行的验证注明「未验证」。

```markdown
#### [版本号或未发布] 功能名称

- 编号与状态　模块编号 · 进行中 / 已实现 / 已发布 / 暂缓
- 日期与依据　YYYY-MM-DD · 提交号、标签或工作区
- 使用场景　谁在什么步骤遇到什么问题
- 实际变更　新增、优化、修复或移除的内容与操作入口
- 数据兼容　旧项目、素材、备份和迁移注意事项
- 验收结果　测试命令、手动复现步骤、结果及未验证范围
- 后续事项　已知限制、关联编号或重新评估条件
```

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
| **Framework** | Next.js 16 (App Router) |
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
