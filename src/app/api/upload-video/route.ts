import { NextRequest, NextResponse } from 'next/server';
import { writeFile } from 'fs/promises';
import { join } from 'path';
import { tmpdir } from 'os';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const videoFile = formData.get('video') as File | null;

    if (!videoFile) {
      return NextResponse.json({ success: false, error: '请上传视频文件' }, { status: 400 });
    }

    // 将视频保存到临时目录
    const bytes = await videoFile.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const uniqueName = `video_${Date.now()}_${videoFile.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const filePath = join(tmpdir(), uniqueName);
    await writeFile(filePath, buffer);

    console.log(`[upload-video] 视频已保存: ${filePath} (${(buffer.length / 1024 / 1024).toFixed(1)}MB)`);

    return NextResponse.json({
      success: true,
      data: {
        file_path: filePath,
        file_name: videoFile.name,
        file_size: buffer.length,
        content_type: videoFile.type,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : '视频上传失败';
    console.error('[upload-video] 错误:', error);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
