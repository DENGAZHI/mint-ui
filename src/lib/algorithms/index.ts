// 模拟算法基类
export interface DetectionResult {
  algorithm_name: string;
  confidence: number;
  data: Record<string, unknown>;
  bboxes?: Array<{
    label: string;
    bbox: [number, number, number, number]; // [x1, y1, x2, y2]
    confidence: number;
  }>;
}

export interface AlgorithmConfig {
  id: string;
  name: string;
  algorithm_type: string;
  input_format: string;
  output_schema: Record<string, unknown> | null;
  run_mode: string;
  priority: number;
  is_enabled: boolean;
  description: string | null;
}

export abstract class BaseAlgorithm {
  abstract name: string;
  abstract algorithmType: string;
  abstract runMode: string;

  abstract predict(imageData: string): Promise<DetectionResult>;
}

// 车辆检测算法
export class VehicleDetectAlgorithm extends BaseAlgorithm {
  name = "vehicle_detect";
  algorithmType = "低点";
  runMode = "常驻小模型";

  async predict(_imageData: string): Promise<DetectionResult> {
    const count = Math.floor(Math.random() * 6);
    const labels = ["car", "truck", "bus", "motorcycle", "bicycle"];
    const bboxes = Array.from({ length: count }, (_, i) => ({
      label: labels[Math.floor(Math.random() * labels.length)],
      bbox: [
        Math.random() * 400,
        Math.random() * 300,
        Math.random() * 400 + 200,
        Math.random() * 300 + 150,
      ] as [number, number, number, number],
      confidence: 0.7 + Math.random() * 0.28,
    }));

    return {
      algorithm_name: this.name,
      confidence: count > 0 ? Math.max(...bboxes.map((b) => b.confidence)) : 0,
      data: { vehicle_count: count },
      bboxes,
    };
  }
}

// 烟火识别算法
export class SmokeFireAlgorithm extends BaseAlgorithm {
  name = "smoke_fire";
  algorithmType = "高点";
  runMode = "常驻小模型";

  async predict(_imageData: string): Promise<DetectionResult> {
    const hasFire = Math.random() > 0.7;
    const hasSmoke = Math.random() > 0.6;
    const confidence = hasFire || hasSmoke ? 0.75 + Math.random() * 0.2 : 0.9 + Math.random() * 0.09;

    const bboxes: Array<{ label: string; bbox: [number, number, number, number]; confidence: number }> = [];
    if (hasFire) {
      bboxes.push({
        label: "fire",
        bbox: [Math.random() * 300, Math.random() * 200, Math.random() * 300 + 200, Math.random() * 200 + 150],
        confidence: 0.8 + Math.random() * 0.15,
      });
    }
    if (hasSmoke) {
      bboxes.push({
        label: "smoke",
        bbox: [Math.random() * 300, Math.random() * 200, Math.random() * 300 + 200, Math.random() * 200 + 150],
        confidence: 0.75 + Math.random() * 0.15,
      });
    }

    return {
      algorithm_name: this.name,
      confidence,
      data: { has_fire: hasFire, has_smoke: hasSmoke },
      bboxes,
    };
  }
}

// 车牌识别算法
export class PlateRecogAlgorithm extends BaseAlgorithm {
  name = "plate_recog";
  algorithmType = "低点";
  runMode = "按需调用";

  async predict(_imageData: string): Promise<DetectionResult> {
    const provinces = ["京", "沪", "粤", "苏", "浙", "鲁", "豫", "川"];
    const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    const plate = `${provinces[Math.floor(Math.random() * provinces.length)]}${letters[Math.floor(Math.random() * letters.length)]}·${String(Math.floor(10000 + Math.random() * 90000))}`;
    const confidence = 0.85 + Math.random() * 0.1;

    return {
      algorithm_name: this.name,
      confidence,
      data: { plate_number: plate },
      bboxes: [
        {
          label: plate,
          bbox: [Math.random() * 300, Math.random() * 200, Math.random() * 300 + 200, Math.random() * 200 + 60],
          confidence,
        },
      ],
    };
  }
}

// 大模型兜底算法
export class LLMFallbackAlgorithm extends BaseAlgorithm {
  name = "llm_fallback";
  algorithmType = "通用";
  runMode = "大模型兜底";

  async predict(_imageData: string): Promise<DetectionResult> {
    const messages = [
      "疑似病虫害/倒伏，请人工复核",
      "图像模糊，无法准确识别，建议重新采集",
      "检测到异常目标，置信度较低，请人工确认",
      "场景复杂度超出模型能力范围，需专家判断",
    ];

    return {
      algorithm_name: this.name,
      confidence: 0.5,
      data: {
        need_review: true,
        message: messages[Math.floor(Math.random() * messages.length)],
      },
    };
  }
}

// 车辆类型分类算法
export class TypeClassifyAlgorithm extends BaseAlgorithm {
  name = "type_classify";
  algorithmType = "低点";
  runMode = "按需调用";

  async predict(_imageData: string): Promise<DetectionResult> {
    const types = ["sedan", "suv", "truck", "van", "bus"];
    const type = types[Math.floor(Math.random() * types.length)];
    const confidence = 0.8 + Math.random() * 0.15;

    return {
      algorithm_name: this.name,
      confidence,
      data: { vehicle_type: type },
    };
  }
}

// 算法注册表
const algorithmRegistry: Map<string, BaseAlgorithm> = new Map();

export function registerAlgorithm(algorithm: BaseAlgorithm): void {
  algorithmRegistry.set(algorithm.name, algorithm);
}

export function getAlgorithm(name: string): BaseAlgorithm | undefined {
  return algorithmRegistry.get(name);
}

export function getAllAlgorithms(): BaseAlgorithm[] {
  return Array.from(algorithmRegistry.values());
}

// 注册默认算法
registerAlgorithm(new VehicleDetectAlgorithm());
registerAlgorithm(new SmokeFireAlgorithm());
registerAlgorithm(new PlateRecogAlgorithm());
registerAlgorithm(new LLMFallbackAlgorithm());
registerAlgorithm(new TypeClassifyAlgorithm());
