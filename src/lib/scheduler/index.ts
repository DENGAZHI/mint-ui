// DAG 执行引擎 - 支持顺序、并行、条件分支、合并

export interface DAGNode {
  id: string;
  next: string[];
}

export interface DAGCondition {
  if: string;
  then: string;
  else: string;
}

export interface DAGConfig {
  name: string;
  nodes: DAGNode[];
  conditions: DAGCondition[];
}

export interface ExecutionContext {
  results: Record<string, unknown>;
  imageData: string;
}

// 解析条件表达式，如 "vehicle_detect.confidence > 0.7"
function evaluateCondition(condition: string, context: ExecutionContext): boolean {
  try {
    const match = condition.match(/^(\w+)\.(\w+)\s*(>|>=|<|<=|==|!=)\s*(.+)$/);
    if (!match) return true;

    const [, algoName, field, operator, valueStr] = match;
    const algoResult = context.results[algoName] as Record<string, unknown> | undefined;
    if (!algoResult) return false;

    const fieldValue = algoResult[field];
    const value = parseFloat(valueStr);
    const numFieldValue = typeof fieldValue === "number" ? fieldValue : parseFloat(String(fieldValue));

    if (isNaN(numFieldValue) || isNaN(value)) return false;

    switch (operator) {
      case ">": return numFieldValue > value;
      case ">=": return numFieldValue >= value;
      case "<": return numFieldValue < value;
      case "<=": return numFieldValue <= value;
      case "==": return numFieldValue === value;
      case "!=": return numFieldValue !== value;
      default: return true;
    }
  } catch {
    return true;
  }
}

// 默认 DAG 配置 - 交通监控链路
export const DEFAULT_DAG_CONFIG: DAGConfig = {
  name: "交通监控链路",
  nodes: [
    { id: "vehicle_detect", next: ["plate_recog", "type_classify"] },
    { id: "plate_recog", next: [] },
    { id: "type_classify", next: [] },
  ],
  conditions: [
    { if: "vehicle_detect.confidence > 0.7", then: "plate_recog", else: "llm_fallback" },
  ],
};

// 烟火检测 DAG
export const FIRE_SMOKE_DAG_CONFIG: DAGConfig = {
  name: "烟火检测链路",
  nodes: [
    { id: "smoke_fire", next: [] },
  ],
  conditions: [],
};

export class DAGEngine {
  private config: DAGConfig;

  constructor(config: DAGConfig) {
    this.config = config;
  }

  // 获取入口节点（没有被其他节点作为 next 的节点）
  getEntryNodes(): string[] {
    const allNext = new Set<string>();
    this.config.nodes.forEach((n) => n.next.forEach((nx) => allNext.add(nx)));
    return this.config.nodes.filter((n) => !allNext.has(n.id)).map((n) => n.id);
  }

  // 执行 DAG，返回每个节点的执行结果
  async execute(
    imageData: string,
    predictFn: (algoName: string, imageData: string) => Promise<unknown>
  ): Promise<ExecutionContext> {
    const context: ExecutionContext = { results: {}, imageData };
    const entryNodes = this.getEntryNodes();

    // BFS 执行
    const executed = new Set<string>();
    const queue = [...entryNodes];

    while (queue.length > 0) {
      const currentBatch = queue.splice(0, queue.length);
      const promises = currentBatch
        .filter((nodeId) => !executed.has(nodeId))
        .map(async (nodeId) => {
          executed.add(nodeId);

          // 检查条件是否允许执行
          const shouldExecute = this.checkConditions(nodeId, context);
          if (!shouldExecute) return;

          // 执行算法
          const result = await predictFn(nodeId, imageData);
          context.results[nodeId] = result;

          // 添加后续节点
          const node = this.config.nodes.find((n) => n.id === nodeId);
          if (node) {
            for (const nextId of node.next) {
              if (!executed.has(nextId)) {
                queue.push(nextId);
              }
            }
          }
        });

      await Promise.all(promises);
    }

    // 处理条件分支中 else 指向的节点
    for (const condition of this.config.conditions) {
      const condResult = evaluateCondition(condition.if, context);
      const targetNode = condResult ? condition.then : condition.else;
      if (targetNode && targetNode !== "end" && !executed.has(targetNode)) {
        const result = await predictFn(targetNode, imageData);
        context.results[targetNode] = result;
      }
    }

    return context;
  }

  private checkConditions(nodeId: string, context: ExecutionContext): boolean {
    // 检查是否有条件限制该节点
    for (const condition of this.config.conditions) {
      if (condition.then === nodeId) {
        return evaluateCondition(condition.if, context);
      }
      if (condition.else === nodeId) {
        return !evaluateCondition(condition.if, context);
      }
    }
    return true;
  }
}
