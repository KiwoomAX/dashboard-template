/* 팝오버 여닫기 — 본부 전환 드롭다운과 설정 판이 함께 쓴다.
   바깥을 누르거나 Esc 를 누르면 닫힌다. 여는 단추와 판 안을 누르는 것은 바깥이 아니다.
   Esc 는 캡처 단계에서 먼저 받고 전달을 끊는다. 그러지 않으면 함께 열린 알림 서랍까지 닫힌다. */
import { useEffect, useRef, useState } from 'react';

export function usePopover<T extends HTMLElement, P extends HTMLElement>() {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<T>(null);
  const panelRef = useRef<P>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    };
    document.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('click', onClick);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  return { open, setOpen, triggerRef, panelRef };
}
