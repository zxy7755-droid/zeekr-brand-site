import type { Metadata } from 'next';
import Image from 'next/image';
import type { ReactNode } from 'react';

import { BASE_PATH, DISCLAIMER } from '@/lib/contract';
import styles from './layout.module.css';

export const metadata: Metadata = {
  title: '企鹅汽车 PENGUIN MOTORS | 官方网站',
  description: '企鹅汽车官方网站：纯电车型、技术、门店与品牌资讯。',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN">
      <body style={{ margin: 0, fontFamily: 'system-ui, -apple-system, sans-serif', color: '#0f172a', background: '#fff' }}>
        <header className={styles.header}>
          <div className={styles.brand}>
            <Image
              className={styles.brandLogo}
              src="/brand/logo.png"
              alt="企鹅汽车品牌标识"
              width={40}
              height={40}
              priority
            />
            <strong className={styles.brandText}>
              企鹅汽车 <span className={styles.brandSub}>PENGUIN MOTORS</span>
            </strong>
          </div>
          <nav className={styles.nav} aria-label="主导航">
            <a className={styles.navLink} href="/">首页</a>
            <a className={styles.navLink} href="/#vehicles">车型</a>
            <a className={styles.navLink} href="/compare">车型对比</a>
            <a className={styles.navLink} href="/#technology">技术与安全</a>
            <a className={styles.navLink} href="/#news">品牌资讯</a>
            <a className={styles.navLink} href={`${BASE_PATH}/register`}>注册</a>
            <a className={styles.navLink} href={`${BASE_PATH}/events/nanjing`}>南京活动</a>
          </nav>
        </header>

        {children}

        <footer className={styles.footer}>
          {DISCLAIMER}
        </footer>
      </body>
    </html>
  );
}
