/**
 * Locks background page scrolling reliably on Desktop, Android Chrome, and iOS Safari
 * without breaking `position: sticky` headers or losing scroll position.
 *
 * Allows vertical scrolling ONLY inside `allowedScrollEl` (e.g. the drawer's `<nav>`),
 * while blocking touchmove/wheel scroll-chaining to the underlying page.
 */
export function lockBackgroundScroll(allowedScrollEl = null) {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return () => {};
  }

  const html = document.documentElement;
  const body = document.body;

  const prevHtmlOverflow = html.style.overflow;
  const prevHtmlOverscroll = html.style.overscrollBehavior;
  const prevBodyOverflow = body.style.overflow;
  const prevBodyOverscroll = body.style.overscrollBehavior;

  html.style.overflow = "hidden";
  html.style.overscrollBehavior = "none";
  body.style.overflow = "hidden";
  body.style.overscrollBehavior = "none";

  let lastTouchY = 0;

  const onTouchStart = (e) => {
    if (e.touches && e.touches.length === 1) {
      lastTouchY = e.touches[0].clientY;
    }
  };

  const onTouchMove = (e) => {
    if (e.touches && e.touches.length > 1) return;

    const target = e.target;
    if (!allowedScrollEl || !allowedScrollEl.contains(target)) {
      if (e.cancelable) e.preventDefault();
      return;
    }

    const canScroll = allowedScrollEl.scrollHeight > allowedScrollEl.clientHeight + 1;
    if (!canScroll) {
      if (e.cancelable) e.preventDefault();
      return;
    }

    const currentY = e.touches?.[0]?.clientY ?? lastTouchY;
    const deltaY = currentY - lastTouchY;
    lastTouchY = currentY;

    const atTop = allowedScrollEl.scrollTop <= 0 && deltaY > 0;
    const atBottom =
      allowedScrollEl.scrollTop + allowedScrollEl.clientHeight >=
        allowedScrollEl.scrollHeight - 1 && deltaY < 0;

    if ((atTop || atBottom) && e.cancelable) {
      e.preventDefault();
    }
  };

  const onWheel = (e) => {
    if (!allowedScrollEl || !allowedScrollEl.contains(e.target)) {
      if (e.cancelable) e.preventDefault();
    }
  };

  document.addEventListener("touchstart", onTouchStart, { passive: true });
  document.addEventListener("touchmove", onTouchMove, { passive: false });
  document.addEventListener("wheel", onWheel, { passive: false });

  return () => {
    html.style.overflow = prevHtmlOverflow;
    html.style.overscrollBehavior = prevHtmlOverscroll;
    body.style.overflow = prevBodyOverflow;
    body.style.overscrollBehavior = prevBodyOverscroll;
    document.removeEventListener("touchstart", onTouchStart);
    document.removeEventListener("touchmove", onTouchMove);
    document.removeEventListener("wheel", onWheel);
  };
}
