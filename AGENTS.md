# 项目上下文

## 项目简介
SAIDA算法调度平台 - 集成AI视觉分析，提供从数据采集、标注、训练到模型验证和部署的全流程解决方案。支持多模态LLM智能识别、国标GB/T 28181、RTSP等多种协议。

### 版本技术栈

- **Framework**: Next.js 16 (App Router)
- **Core**: React 19
- **Language**: TypeScript 5
- **UI 组件**: shadcn/ui (基于 Radix UI)
- **Styling**: Tailwind CSS 4（毛玻璃深色科技风）
- **Database**: Supabase (PostgreSQL)
- **WebSocket**: ws 库 (自定义服务器)
- **LLM**: coze-coding-dev-sdk（多模态图片识别）

## 目录结构

```
├── public/                 # 静态资源
├── src/
│   ├── app/                # 页面路由与布局
│   │   ├── page.tsx              # 工作台概览
│   │   ├── layout.tsx            # 根布局（next/font Inter）
│   │   ├── globals.css           # 全局样式（毛玻璃深色主题）
│   │   ├── upload-detect/        # 智能预检-上传检测
│   │   ├── detect-tasks/         # 智能预检-检测任务
│   │   ├── data-center/          # 智能预检-数据中心
│   │   ├── label-management/     # 标签系统-标签管理
│   │   ├── model-management/     # 模型管理-模型配置
│   │   ├── token-usage/          # 模型管理-用量统计
│   │   └── api/                  # API 路由
│   │       ├── algorithms/       # 算法 CRUD
│   │       ├── detect/           # 多模态LLM图片识别（支持model_id+token追踪）
│   │       ├── detect-video/     # 多模态LLM视频帧检测
│   │       ├── models/           # 模型管理 CRUD
│   │       ├── scenes/           # 场景管理（含标签绑定）
│   │       ├── token-usage/      # Token消耗统计
│   │       ├── upload/           # 图片上传与检测（旧）
│   │       ├── video/start/      # 视频流启动
│   │       ├── video/stop/       # 视频流停止
│   │       ├── history/          # 任务历史查询
│   │       ├── gb/register/      # 国标模拟注册
│   │       └── init-data/        # 数据初始化
│   ├── components/
│   │   ├── layout/               # AppLayout（侧边栏+顶栏）
│   │   └── ui/                   # shadcn/ui 组件库
│   ├── lib/                      # 工具库
│   │   ├── algorithms/           # 模拟算法（车辆检测、烟火识别、车牌识别等）
│   │   ├── scheduler/            # DAG 执行引擎
│   │   ├── video/                # GB28181 国标模拟
│   │   ├── websocket/            # WebSocket 连接管理
│   │   ├── api.ts                # API 调用封装
│   │   ├── ws-client.ts          # WebSocket 客户端
│   │   └── utils.ts              # 通用工具函数
│   └── storage/database/         # Supabase 数据库
```

## 包管理规范

**仅允许使用 pnpm** 作为包管理器，**严禁使用 npm 或 yarn**。

## API 端点

| 端点 | 方法 | 说明 |
|------|------|------|
| `/api/algorithms` | GET/POST | 算法列表/创建 |
| `/api/algorithms/[id]` | PUT/DELETE | 算法更新/删除 |
| `/api/detect` | POST | 多模态LLM图片识别（支持model_id+token追踪） |
| `/api/detect-frames` | POST | 浏览器端提取帧的批量检测（JSON body含base64帧数组，避免413） |
| `/api/detect-video` | POST | 多模态LLM视频帧检测（支持video_file_path/流地址） |
| `/api/upload-video` | POST | 视频文件上传（返回临时文件路径供detect-video使用） |
| `/api/models` | GET/POST | 模型列表/创建 |
| `/api/models/[id]` | PUT/DELETE | 模型更新/删除 |
| `/api/scenes` | GET/POST | 场景列表/创建（含标签绑定） |
| `/api/scenes/[id]` | PUT/DELETE | 场景更新/删除（含标签绑定更新） |
| `/api/token-usage` | GET/POST | Token消耗统计/记录 |
| `/api/upload` | POST | 图片上传与检测（旧） |
| `/api/video/start` | POST | 启动视频流任务 |
| `/api/video/stop/[taskId]` | POST | 停止视频流任务 |
| `/api/gb/register` | POST | 国标模拟注册 |
| `/api/history` | GET | 任务历史列表 |
| `/api/history/[taskId]` | GET/DELETE | 任务详情/删除 |
| `/api/init-data` | POST | 初始化默认数据 |

## 开发规范

### 编码规范
- 默认按 TypeScript `strict` 心智写代码
- 禁止隐式 `any` 和 `as any`
- next.config 配置路径使用动态拼接

### UI 设计规范
- 背景: #070A14（深蓝黑）
- 玻璃层: rgba(255,255,255,.08)
- 主色: #7C5CFF（紫色）
- 强调色: #69E7FF（青蓝）
- 成功: #62FAD3 / 警告: #FFB020 / 错误: #FF5757
- 毛玻璃风格、霓虹发光效果、脉冲呼吸动画
- 不用厚重实线边框、普通蓝白后台感、廉价3D素材

### Hydration 问题防范
- 使用 'use client' + useEffect + useState 处理客户端动态内容
- 禁止在 JSX 中直接使用 typeof window、Date.now()、Math.random()
- 禁止使用 head 标签引入资源

### 字体加载
- 使用 next/font 加载 Inter 字体（不要在 CSS 中使用 @import 引入 Google Fonts）
