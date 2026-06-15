// POST /api/init-data - 初始化默认数据（算法配置等）
import { NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";

const DEFAULT_ALGORITHMS = [
  {
    name: "vehicle_detect",
    algorithm_type: "低点",
    input_format: "图片",
    output_schema: {
      type: "object",
      properties: {
        vehicle_count: { type: "number" },
        bboxes: { type: "array", items: { type: "object" } },
      },
    },
    run_mode: "常驻小模型",
    priority: 10,
    is_enabled: true,
    description: "车辆检测算法，返回车辆边界框和类型",
  },
  {
    name: "smoke_fire",
    algorithm_type: "高点",
    input_format: "图片",
    output_schema: {
      type: "object",
      properties: {
        has_fire: { type: "boolean" },
        has_smoke: { type: "boolean" },
      },
    },
    run_mode: "常驻小模型",
    priority: 9,
    is_enabled: true,
    description: "烟火识别算法，检测火焰和烟雾",
  },
  {
    name: "plate_recog",
    algorithm_type: "低点",
    input_format: "图片",
    output_schema: {
      type: "object",
      properties: {
        plate_number: { type: "string" },
      },
    },
    run_mode: "按需调用",
    priority: 8,
    is_enabled: true,
    description: "车牌识别算法，返回车牌号和置信度",
  },
  {
    name: "type_classify",
    algorithm_type: "低点",
    input_format: "图片",
    output_schema: {
      type: "object",
      properties: {
        vehicle_type: { type: "string" },
      },
    },
    run_mode: "按需调用",
    priority: 7,
    is_enabled: true,
    description: "车辆类型分类算法",
  },
  {
    name: "llm_fallback",
    algorithm_type: "通用",
    input_format: "图片",
    output_schema: {
      type: "object",
      properties: {
        need_review: { type: "boolean" },
        message: { type: "string" },
      },
    },
    run_mode: "大模型兜底",
    priority: 1,
    is_enabled: true,
    description: "大模型兜底算法，当主算法置信度低于阈值时触发人工复核",
  },
];

export async function POST() {
  try {
    const client = getSupabaseClient();

    // 检查是否已有数据
    const { data: existing } = await client.from("algorithms").select("id").limit(1);
    if (existing && existing.length > 0) {
      return NextResponse.json({ success: true, message: "数据已初始化，跳过" });
    }

    // 插入默认算法
    const { error } = await client.from("algorithms").insert(DEFAULT_ALGORITHMS);
    if (error) throw new Error(`初始化数据失败: ${error.message}`);

    return NextResponse.json({ success: true, message: "初始化成功", data: { algorithm_count: DEFAULT_ALGORITHMS.length } });
  } catch (err) {
    const message = err instanceof Error ? err.message : "未知错误";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
