# 项目上下文

## 项目简介
算法调度平台 - 支持图片上传和视频流接入的智能算法调度平台，支持国标 GB/T 28181、RTSP 等多种协议。

### 版本技术栈

- **Framework**: Next.js 16 (App Router)
- **Core**: React 19
- **Language**: TypeScript 5
- **UI 组件**: shadcn/ui (基于 Radix UI)
- **Styling**: Tailwind CSS 4
- **Database**: Supabase (PostgreSQL)
- **WebSocket**: ws 库 (自定义服务器)

## 目录结构

```
├── public/                 # 静态资源
├── scripts/                # 构建与启动脚本
├── src/
│   ├── app/                # 页面路由与布局
│   │   ├── page.tsx        # 概览仪表盘
│   │   ├── layout.tsx      # 根布局
│   │   ├── algorithms/     # 算法管理页面
│   │   ├── image-detect/   # 图片检测页面
│   │   ├── video-stream/   # 视频流接入页面
│   │   ├── history/        # 任务历史页面
│   │   ├── globals.css     # 全局样式
│   │   └── api/            # API 路由
│   │       ├── algorithms/       # 算法 CRUD
│   │       ├── upload/           # 图片上传与检测
│   │       ├── video/start/      # 视频流启动
│   │       ├── video/stop/       # 视频流停止
│   │       ├── history/          # 任务历史查询
│   │       ├── gb/register/      # 国标模拟注册
│   │       └── init-data/        # 数据初始化
│   ├── components/
│   │   ├── layout/         # 布局组件
│   │   └── ui/             # Shadcn UI 组件库
│   ├── hooks/              # 自定义 Hooks
│   ├── lib/                # 工具库
│   │   ├── algorithms/     # 模拟算法（车辆检测、烟火识别、车牌识别等）
│   │   ├── scheduler/      # DAG 执行引擎
│   │   ├── video/          # GB28181 国标模拟
│   │   ├── websocket/      # WebSocket 连接管理
│   │   ├── api.ts          # API 调用封装
│   │   ├── ws-client.ts    # WebSocket 客户端
│   │   └── utils.ts        # 通用工具函数
│   ├── storage/database/   # Supabase 数据库
│   ├── ws-handlers/        # WebSocket 处理器
│   └── server.ts           # 自定义服务端入口 (含 WebSocket)
├── next.config.ts          # Next.js 配置
├── package.json            # 项目依赖管理
└── tsconfig.json           # TypeScript 配置
```

## 包管理规范

**仅允许使用 pnpm** 作为包管理器，**严禁使用 npm 或 yarn**。

## API 端点

| 端点 | 方法 | 说明 |
|------|------|------|
| `/api/algorithms` | GET/POST | 算法列表/创建 |
| `/api/algorithms/[id]` | PUT/DELETE | 算法更新/删除 |
| `/api/upload` | POST | 图片上传与检测 |
| `/api/video/start` | POST | 启动视频流任务 |
| `/api/video/stop/[taskId]` | POST | 停止视频流任务 |
| `/api/gb/register` | POST | 国标模拟注册 |
| `/api/history` | GET | 任务历史列表 |
| `/api/history/[taskId]` | GET | 任务详情 |
| `/api/init-data` | POST | 初始化默认数据 |
| `/ws/video` | WebSocket | 视频检测实时推送 |

## 开发规范

### 编码规范
- 默认按 TypeScript `strict` 心智写代码
- 禁止隐式 `any` 和 `as any`
- next.config 配置路径使用动态拼接

### Hydration 问题防范
- 使用 'use client' + useEffect + useState 处理客户端动态内容
- 禁止在 JSX 中直接使用 typeof window、Date.now()、Math.random()
- 禁止使用 head 标签

## UI 设计规范
- 背景: #F5F7FA（冷灰白）
- 卡片: #FFFFFF
- 主色: #3B82F6（淡蓝）
- 成功: #10B981 / 警告: #F59E0B / 错误: #EF4444
- 扁平化设计、微圆角、轻阴影
- 不用渐变色按钮、不用暗色主题、不用大圆角
