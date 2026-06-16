// API 调用封装

const BASE_URL = "";

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${url}`, {
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
    ...options,
  });

  const data = await res.json();
  if (!data.success) {
    throw new Error(data.error || "请求失败");
  }
  return data.data as T;
}

// 算法管理
export const algorithmApi = {
  list: () => request<Array<Record<string, unknown>>>("/api/algorithms"),
  create: (data: Record<string, unknown>) =>
    request<Record<string, unknown>>("/api/algorithms", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  update: (id: string, data: Record<string, unknown>) =>
    request<Record<string, unknown>>(`/api/algorithms/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),
  delete: (id: string) =>
    request<void>(`/api/algorithms/${id}`, { method: "DELETE" }),
};

// 图片上传（兼容旧接口）
export const uploadApi = {
  upload: async (files: File[], dagName: string) => {
    const formData = new FormData();
    files.forEach((f) => formData.append("images", f));
    formData.append("dag", dagName);

    const res = await fetch(`${BASE_URL}/api/upload`, {
      method: "POST",
      body: formData,
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || "上传失败");
    return data.data;
  },
};

// 多模态智能检测
export const detectApi = {
  detect: async (files: File[], options?: { scene_id?: string; label_names?: string[]; threshold?: number; output_mode?: string; model_id?: string }) => {
    const formData = new FormData();
    files.forEach((f) => formData.append("images", f));
    if (options?.scene_id) formData.append("scene_id", options.scene_id);
    if (options?.label_names?.length) formData.append("label_names", JSON.stringify(options.label_names));
    if (options?.threshold !== undefined) formData.append("threshold", options.threshold.toString());
    if (options?.output_mode) formData.append("output_mode", options.output_mode);
    if (options?.model_id) formData.append("model_id", options.model_id);

    const res = await fetch(`${BASE_URL}/api/detect`, {
      method: "POST",
      body: formData,
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || "检测失败");
    return data.data;
  },
};

// 视频流
export const videoApi = {
  start: (data: Record<string, unknown>) =>
    request<Record<string, unknown>>("/api/video/start", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  stop: (taskId: string) =>
    request<Record<string, unknown>>(`/api/video/stop/${taskId}`, {
      method: "POST",
    }),
};

// 国标注册
export const gbApi = {
  register: (data: Record<string, unknown>) =>
    request<Record<string, unknown>>("/api/gb/register", {
      method: "POST",
      body: JSON.stringify(data),
    }),
};

// 任务历史
export const historyApi = {
  list: (params?: { task_type?: string; page?: number; page_size?: number }) => {
    const searchParams = new URLSearchParams();
    if (params?.task_type) searchParams.set("task_type", params.task_type);
    if (params?.page) searchParams.set("page", String(params.page));
    if (params?.page_size) searchParams.set("page_size", String(params.page_size));
    const qs = searchParams.toString();
    return request<{ tasks: Array<Record<string, unknown>>; total: number; page: number; page_size: number }>(
      `/api/history${qs ? `?${qs}` : ""}`
    );
  },
  detail: (taskId: string) =>
    request<{ task: Record<string, unknown>; results: Array<Record<string, unknown>> }>(`/api/history/${taskId}`),
};

// 初始化数据
export const initData = () =>
  request<Record<string, unknown>>("/api/init-data", { method: "POST" });

// 标签管理
export const labelApi = {
  list: () => request<Array<Record<string, unknown>>>("/api/labels"),
  create: (data: Record<string, unknown>) =>
    request<Record<string, unknown>>("/api/labels", { method: "POST", body: JSON.stringify(data) }),
  update: (id: string, data: Record<string, unknown>) =>
    request<Record<string, unknown>>(`/api/labels?id=${id}`, { method: "PUT", body: JSON.stringify(data) }),
  delete: (id: string) =>
    request<void>(`/api/labels?id=${id}`, { method: "DELETE" }),
};

// 场景管理
export const sceneApi = {
  list: (withLabels?: boolean) =>
    request<Array<Record<string, unknown>>>(`/api/scenes${withLabels ? "?with_labels=true" : ""}`),
  create: (data: Record<string, unknown>) =>
    request<Record<string, unknown>>("/api/scenes", { method: "POST", body: JSON.stringify(data) }),
  update: (data: Record<string, unknown>) =>
    request<Record<string, unknown>>("/api/scenes", { method: "PUT", body: JSON.stringify(data) }),
  delete: (id: string) =>
    request<void>(`/api/scenes?id=${id}`, { method: "DELETE" }),
};

// 模型管理
export const modelApi = {
  list: (enabled?: boolean) =>
    request<Array<Record<string, unknown>>>(`/api/models${enabled !== undefined ? `?enabled=${enabled}` : ""}`),
  create: (data: Record<string, unknown>) =>
    request<Record<string, unknown>>("/api/models", { method: "POST", body: JSON.stringify(data) }),
  update: (id: string, data: Record<string, unknown>) =>
    request<Record<string, unknown>>(`/api/models/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  delete: (id: string) =>
    request<void>(`/api/models/${id}`, { method: "DELETE" }),
};

// Token 用量统计
export const tokenUsageApi = {
  list: (params?: { model_id?: string; days?: number; page?: number; page_size?: number }) => {
    const searchParams = new URLSearchParams();
    if (params?.model_id) searchParams.set("model_id", params.model_id);
    if (params?.days) searchParams.set("days", String(params.days));
    if (params?.page) searchParams.set("page", String(params.page));
    if (params?.page_size) searchParams.set("page_size", String(params.page_size));
    const qs = searchParams.toString();
    return request<{ records: Array<Record<string, unknown>>; total: number; page: number; page_size: number; stats: Record<string, unknown> }>(
      `/api/token-usage${qs ? `?${qs}` : ""}`
    );
  },
  record: (data: Record<string, unknown>) =>
    request<Record<string, unknown>>("/api/token-usage", { method: "POST", body: JSON.stringify(data) }),
};
