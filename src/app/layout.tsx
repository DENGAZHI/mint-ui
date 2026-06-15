import type { Metadata } from 'next';
import './globals.css';
import AppLayout from '@/components/layout/AppLayout';

export const metadata: Metadata = {
  title: {
    default: '算法调度平台',
    template: '%s | 算法调度平台',
  },
  description: '支持图片上传和视频流接入的智能算法调度平台，支持国标GB/T 28181、RTSP等多种协议',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <body className="antialiased">
        <AppLayout>{children}</AppLayout>
      </body>
    </html>
  );
}
