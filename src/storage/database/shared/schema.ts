import { pgTable, serial, varchar, timestamp, boolean, integer, text, jsonb, index } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"

// 系统表 - 不可删除
export const healthCheck = pgTable("health_check", {
  id: serial().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
});

// 算法配置表
export const algorithms = pgTable(
  "algorithms",
  {
    id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
    name: varchar("name", { length: 100 }).notNull().unique(),
    algorithm_type: varchar("algorithm_type", { length: 50 }).notNull().default("低点"),
    input_format: varchar("input_format", { length: 20 }).notNull().default("图片"),
    output_schema: jsonb("output_schema"),
    run_mode: varchar("run_mode", { length: 30 }).notNull().default("按需调用"),
    priority: integer("priority").notNull().default(0),
    is_enabled: boolean("is_enabled").notNull().default(true),
    description: text("description"),
    created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updated_at: timestamp("updated_at", { withTimezone: true }),
  },
  (table) => [
    index("algorithms_name_idx").on(table.name),
    index("algorithms_enabled_idx").on(table.is_enabled),
    index("algorithms_priority_idx").on(table.priority),
  ]
);

// 任务记录表
export const tasks = pgTable(
  "tasks",
  {
    id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
    task_type: varchar("task_type", { length: 20 }).notNull(), // image / video
    status: varchar("status", { length: 20 }).notNull().default("pending"), // pending, running, completed, failed, stopped
    protocol_type: varchar("protocol_type", { length: 20 }), // rtsp, hls, http-flv, local, gb28181
    stream_url: text("stream_url"),
    gb_params: jsonb("gb_params"), // 国标参数 { sip_server, device_id, channel_id, username, password }
    frame_interval: integer("frame_interval").default(1), // 抽帧频率（秒）
    dag_config: jsonb("dag_config"), // DAG 配置
    created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updated_at: timestamp("updated_at", { withTimezone: true }),
    stopped_at: timestamp("stopped_at", { withTimezone: true }),
  },
  (table) => [
    index("tasks_type_idx").on(table.task_type),
    index("tasks_status_idx").on(table.status),
    index("tasks_created_at_idx").on(table.created_at),
  ]
);

// 检测结果表
export const results = pgTable(
  "results",
  {
    id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
    task_id: varchar("task_id", { length: 36 }).notNull().references(() => tasks.id, { onDelete: "cascade" }),
    frame_index: integer("frame_index"),
    timestamp: timestamp("timestamp", { withTimezone: true }),
    algorithm_name: varchar("algorithm_name", { length: 100 }),
    detection_result: jsonb("detection_result"), // 检测结果数据
    annotated_image: text("annotated_image"), // base64 标注图片
    original_image: text("original_image"), // base64 原始图片
    created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("results_task_id_idx").on(table.task_id),
    index("results_algorithm_name_idx").on(table.algorithm_name),
    index("results_created_at_idx").on(table.created_at),
  ]
);
