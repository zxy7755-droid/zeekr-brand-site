'use client';

import { useEffect, useRef, useState } from 'react';

import styles from './nanjing.module.css';

type Status = 'idle' | 'spinning' | 'result';

const PRIZES = [
  '谢谢参与',
  '门店优惠券（示意）',
  '品牌贴纸（示意）',
  '互动徽章（示意）',
  '感谢卡（示意）',
  '品牌周边（示意）',
  '欢迎参与',
  '谢谢参与',
] as const;

const SEGMENT_DEGREES = 360 / PRIZES.length;
const SPIN_TURNS = 5;
const SPIN_DURATION_MS = 2600;
const REDUCED_SPIN_DURATION_MS = 200;

export default function NanjingEventPage() {
  const [status, setStatus] = useState<Status>('idle');
  const [rotation, setRotation] = useState(0);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const spinTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (spinTimer.current !== null) {
        clearTimeout(spinTimer.current);
        spinTimer.current = null;
      }
    },
    [],
  );

  function startSpin(): void {
    if (status !== 'idle') return;

    const index = Math.floor(Math.random() * PRIZES.length);
    const centerAngle = index * SEGMENT_DEGREES;
    const currentNormalized = ((rotation % 360) + 360) % 360;
    const targetNormalized = (360 - centerAngle) % 360;
    const delta = (targetNormalized - currentNormalized + 360) % 360;
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration = prefersReducedMotion ? REDUCED_SPIN_DURATION_MS : SPIN_DURATION_MS;

    if (spinTimer.current !== null) {
      clearTimeout(spinTimer.current);
    }

    setSelectedIndex(index);
    setStatus('spinning');
    setRotation(rotation + SPIN_TURNS * 360 + delta);
    spinTimer.current = setTimeout(() => {
      spinTimer.current = null;
      setStatus('result');
    }, duration);
  }

  function resetSpin(): void {
    if (spinTimer.current !== null) {
      clearTimeout(spinTimer.current);
      spinTimer.current = null;
    }
    // idle 态不带旋转过渡，角度瞬时归位，避免 2.6s 反向动画与 idle 态并存（M3）
    setStatus('idle');
    setSelectedIndex(null);
    setRotation(0);
  }

  const statusText =
    status === 'spinning'
      ? '抽奖进行中，本页仅作界面演示，不会产生真实奖品。'
      : status === 'result' && selectedIndex !== null
        ? `本次为界面演示，未获得真实奖品。示意结果：${PRIZES[selectedIndex]}。`
        : '当前为待抽奖状态，点击按钮开始界面演示。';

  return (
    <main className={styles.main} data-testid="nanjing-event-page">
      <h1 id="nanjing-event-heading" className={styles.title}>
        南京门店用户活动（界面演示）
      </h1>
      <p className={styles.demoNotice}>
        本页为界面演示，奖项与门店信息均为示意，不产生真实奖品或权益。
      </p>

      <div className={styles.layout}>
        <section className={styles.wheelSection} aria-labelledby="nanjing-event-heading">
          <div
            className={styles.wheelStage}
            data-testid="nanjing-wheel"
            role="img"
            aria-label="大转盘示意盘面，包含 8 个示意扇区"
          >
            <div
              className={`${styles.wheel}${status === 'spinning' ? ` ${styles.wheelSpinning}` : ''}`}
              style={{ transform: `rotate(${rotation}deg)` }}
            >
              <div className={styles.wheelLabels} aria-hidden="true">
                {PRIZES.map((prize, index) => {
                  const angle = index * SEGMENT_DEGREES;
                  return (
                    <span
                      key={`${prize}-${index}`}
                      className={styles.wheelLabel}
                      style={{
                        transform: `rotate(${angle}deg) translateY(calc(-1 * clamp(88px, 30vw, 150px))) rotate(${-angle}deg)`,
                      }}
                    >
                      {prize}
                    </span>
                  );
                })}
              </div>
              <span className={styles.hub} aria-hidden="true">
                PENGUIN
              </span>
            </div>
            <span className={styles.pointer} aria-hidden="true" />
          </div>

          {/* M1：盘面 role="img" 的后代对读屏不可达，另提供视觉隐藏但读屏可读的示意奖项列表 */}
          <ul className={styles.srOnly} aria-label="示意奖项列表（共 8 项，均为示意文案）">
            {PRIZES.map((prize, index) => (
              <li key={`prize-list-${index}`}>{`第 ${index + 1} 个扇区：${prize}`}</li>
            ))}
          </ul>

          <div className={styles.controls}>
            <button
              className={styles.button}
              type="button"
              data-testid="nanjing-spin-button"
              onClick={startSpin}
              disabled={status !== 'idle'}
            >
              开始抽奖（界面演示）
            </button>
            <p
              className={styles.status}
              data-testid="nanjing-result"
              role="status"
              aria-live="polite"
              aria-atomic="true"
            >
              {statusText}
            </p>
            {status === 'result' && (
              <button
                className={styles.secondaryButton}
                type="button"
                data-testid="nanjing-reset-button"
                onClick={resetSpin}
              >
                再抽一次
              </button>
            )}
          </div>
        </section>

        <section className={styles.info} aria-labelledby="nanjing-store-heading">
          <h2 id="nanjing-store-heading" className={styles.sectionTitle}>
            南京门店信息（示意）
          </h2>
          <dl className={styles.facts}>
            <div className={styles.fact}>
              <dt>门店名称</dt>
              <dd>南京新街口互动空间（工程示意）</dd>
            </div>
            <div className={styles.fact}>
              <dt>所在区域</dt>
              <dd>南京市玄武区（工程示意）</dd>
            </div>
            <div className={styles.fact}>
              <dt>营业时间</dt>
              <dd>10:00–20:00（工程示意）</dd>
            </div>
          </dl>
          <p className={styles.storeNote}>
            以上门店信息为工程示意，不对应真实网点，不提供真实电话或预约入口。
          </p>
        </section>
      </div>
    </main>
  );
}
