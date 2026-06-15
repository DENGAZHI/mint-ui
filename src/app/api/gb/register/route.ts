// POST /api/gb/register - 模拟国标设备注册
import { NextRequest, NextResponse } from "next/server";
import { simulateGBStream, type GB28181Params } from "@/lib/video/gb28181-sim";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { sip_server, sip_port, device_id, channel_id, username, password } = body;

    if (!sip_server || !device_id || !channel_id) {
      return NextResponse.json(
        { success: false, error: "请提供完整的国标参数（SIP服务器、设备ID、通道ID）" },
        { status: 400 }
      );
    }

    const result = simulateGBStream({
      sip_server,
      sip_port: sip_port || 5060,
      device_id,
      channel_id,
      username,
      password,
    } as GB28181Params);

    return NextResponse.json({
      success: true,
      data: result,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "未知错误";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
