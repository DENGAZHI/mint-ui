// GB/T 28181 国标模拟模块
export interface GB28181Params {
  sip_server: string;
  sip_port: number;
  device_id: string;
  channel_id: string;
  username?: string;
  password?: string;
}

export interface GBRegistrationResult {
  success: boolean;
  mock_rtsp_url: string;
  message: string;
  sim_log: string[];
}

/**
 * 模拟国标 GB/T 28181 信令交互流程
 * 
 * 实际生产中，这里应该对接真实的国标网关（如 WVP-Pro、ZLMediaKit 等）
 * 本模块模拟 SIP 注册、目录查询、实时点播等信令流程，
 * 最终返回一个可拉取的模拟 RTSP 地址
 */
export function simulateGBStream(params: GB28181Params): GBRegistrationResult {
  const logs: string[] = [];

  // 1. 模拟 SIP 注册
  logs.push(`[SIP] 向 SIP 服务器 ${params.sip_server}:${params.sip_port} 发送 REGISTER 请求`);
  logs.push(`[SIP] 设备 ${params.device_id} 注册成功`);
  logs.push(`[SIP] 注册有效期: 3600秒`);

  // 2. 模拟目录查询
  logs.push(`[SIP] 发送目录查询请求 (MESSAGE)`);
  logs.push(`[SIP] 收到目录响应，发现通道 ${params.channel_id}`);
  logs.push(`[SIP] 通道状态: 在线`);

  // 3. 模拟实时点播 (INVITE)
  logs.push(`[SIP] 发送 INVITE 请求，点播通道 ${params.channel_id}`);
  logs.push(`[SIP] 收到 200 OK，媒体协商完成`);
  logs.push(`[SIP] SDP: 媒体格式 H.264, 分辨率 1920x1080`);

  // 4. 生成模拟 RTSP 地址
  // 在实际生产中，国标网关会将 GB28181 流转为 RTSP/HLS/FLV 等
  // 这里使用一个公开的测试 RTSP 流作为模拟
  const mockRtspUrl = "rtsp://wowzaec2demo.streamlock.net/vod/mp4:BigBuckBunny_115k.mov";

  logs.push(`[SIP] 国标模拟模式：流地址映射为 ${mockRtspUrl}`);
  logs.push(`[提示] 实际使用时请替换为真实国标网关转换后的 RTSP 地址`);

  return {
    success: true,
    mock_rtsp_url: mockRtspUrl,
    message: `国标设备 ${params.device_id} 通道 ${params.channel_id} 模拟注册成功，已生成模拟 RTSP 地址`,
    sim_log: logs,
  };
}

/**
 * 模拟国标 BYE 信令（停止点播）
 */
export function simulateGBBye(deviceId: string, channelId: string): string[] {
  return [
    `[SIP] 发送 BYE 请求，停止通道 ${channelId} 的点播`,
    `[SIP] 设备 ${deviceId} 确认停止`,
    `[SIP] 会话已终止`,
  ];
}
