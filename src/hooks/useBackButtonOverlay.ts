import { useEffect, useRef } from 'react';

interface OverlayEntry {
  id: string;
  close: () => void;
}

/**
 * مكدس خفيف لإغلاق النوافذ المنبثقة (مثل تكبير QR أو نافذة تعديل المنتج)
 * عند الضغط على زر الرجوع في الموبايل قبل الرجوع للشاشة السابقة.
 */
const overlayStack: OverlayEntry[] = [];
let overlayCounter = 0;

export function popTopOverlay(): boolean {
  const top = overlayStack.pop();
  if (!top) return false;
  top.close();
  return true;
}

export function hasOpenOverlay(): boolean {
  return overlayStack.length > 0;
}

export function useBackButtonOverlay(isOpen: boolean, onClose: () => void): void {
  const onCloseRef = useRef(onClose);
  const entryIdRef = useRef<string | null>(null);
  const pushedHistoryRef = useRef(false);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;

    const id = `overlay-${++overlayCounter}`;
    entryIdRef.current = id;
    pushedHistoryRef.current = true;

    const entry: OverlayEntry = {
      id,
      close: () => {
        // Entry was already popped via browser popstate
        pushedHistoryRef.current = false;
        entryIdRef.current = null;
        onCloseRef.current();
      },
    };
    overlayStack.push(entry);

    window.history.pushState(
      { ...(window.history.state ?? {}), __overlayId: id },
      '',
    );

    return () => {
      const idx = overlayStack.findIndex((e) => e.id === id);
      if (idx >= 0) {
        overlayStack.splice(idx, 1);
      }

      // If closed programmatically via UI button (not via browser back),
      // remove the dummy history entry safely.
      if (pushedHistoryRef.current && window.history.state?.__overlayId === id) {
        pushedHistoryRef.current = false;
        entryIdRef.current = null;
        window.history.back();
      } else {
        pushedHistoryRef.current = false;
        entryIdRef.current = null;
      }
    };
  }, [isOpen]);
}
