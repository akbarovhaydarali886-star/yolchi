import { Component, lazy, Suspense, useEffect, useRef, useState } from 'react';
import { usePrefersReducedMotion } from '../lib.js';
import TransportArt from './TransportArt.jsx';

// three.js og'ir kutubxona — alohida bo'lak qilib, kerak bo'lganda yuklaymiz
const Scene3D = lazy(() => import('./Scene3D.jsx'));

class WebGLBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

// Sahna ekrandan chiqsa yoki tab yashirilsa, kadr chizishni to'xtatamiz
function useVisible(ref) {
  const [inView, setInView] = useState(true);
  const [pageVisible, setPageVisible] = useState(() => !document.hidden);
  useEffect(() => {
    const el = ref.current;
    if (!el || !('IntersectionObserver' in window)) return undefined;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { rootMargin: '80px' });
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);
  useEffect(() => {
    const onVis = () => setPageVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);
  return inView && pageVisible;
}

export default function SceneSlot({ kind, fallbackKind, className = '', interactive = true }) {
  const reduced = usePrefersReducedMotion();
  const fallback = <TransportArt kind={fallbackKind ?? kind} />;
  const ref = useRef(null);
  const visible = useVisible(ref);
  return (
    <div ref={ref} className={`scene ${className}`}>
      <WebGLBoundary fallback={fallback}>
        <Suspense fallback={kind === 'diorama' ? <div className="scene-loading">3D sahna yuklanmoqda</div> : fallback}>
          <Scene3D kind={kind} animate={!reduced} active={visible} interactive={interactive} />
        </Suspense>
      </WebGLBoundary>
      {interactive && <span className="scene-hint">Aylantirish uchun suring</span>}
    </div>
  );
}
