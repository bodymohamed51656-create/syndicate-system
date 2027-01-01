import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { QRCodeSVG } from "qrcode.react";
import { THEME_COLORS } from "../config/theme";
import AppShell from "../components/AppShell";
import EmptyStateVisual from "../components/ui/EmptyStateVisual";
import ModalDialog from "../components/ui/ModalDialog";
import { CardsSkeletonGrid } from "../components/ui/SkeletonLoaders";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import {
  cancelEventRegistration,
  isEventRegistrable,
  registerForEvent,
  subscribeEventCounts,
  subscribeMyEventRegistrations,
} from "../services/eventRegistrationsService";
import { subscribePublishedNews } from "../services/newsService";

export default function NewsPage() {
  const { user, profile } = useAuth();
  const toast = useToast();

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [queryText, setQueryText] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [activeItem, setActiveItem] = useState(null);
  const [myRegistrations, setMyRegistrations] = useState({});
  const [eventCounts, setEventCounts] = useState({});
  const [busyEventId, setBusyEventId] = useState("");
  const [ticketModal, setTicketModal] = useState(null);
  const qrWrapperRef = useRef(null);

  useEffect(() => {
    if (typeof document === "undefined") return undefined;
    if (ticketModal) {
      document.body.classList.add("printing-ticket");
    } else {
      document.body.classList.remove("printing-ticket");
    }
    return () => {
      document.body.classList.remove("printing-ticket");
    };
  }, [ticketModal]);

  const handleDownloadQrPng = () => {
    if (!ticketModal || !qrWrapperRef.current) return;
    const svgEl = qrWrapperRef.current.querySelector("svg");
    if (!svgEl) return;

    const serialized = new XMLSerializer().serializeToString(svgEl);
    const svgBlob = new Blob([serialized], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const size = 640;
      const padding = 48;
      const canvas = document.createElement("canvas");
      canvas.width = size + padding * 2;
      canvas.height = size + padding * 2;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, padding, padding, size, size);
        const pngUrl = canvas.toDataURL("image/png");
        const link = document.createElement("a");
        link.href = pngUrl;
        link.download = `${ticketModal.ticketCode || "event-ticket"}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        toast.success("تم حفظ صورة رمز QR بنجاح.");
      }
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      toast.error("تعذر حفظ صورة رمز QR.");
    };
    img.src = url;
  };

  useEffect(() => {
    const unsubNews = subscribePublishedNews(
      (list) => {
        setItems(list);
        setLoading(false);
      },
      () => setLoading(false)
    );
    const unsubCounts = subscribeEventCounts(setEventCounts, () => setEventCounts({}));
    const unsubMine = subscribeMyEventRegistrations(
      user?.uid,
      setMyRegistrations,
      () => setMyRegistrations({})
    );

    return () => {
      unsubNews();
      unsubCounts();
      unsubMine();
    };
  }, [user?.uid]);

  const categories = useMemo(() => {
    const set = new Set(items.map((item) => item.category).filter(Boolean));
    return ["all", ...Array.from(set)];
  }, [items]);

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return items.filter((item) => {
      const catOk = selectedCategory === "all" || item.category === selectedCategory;
      const textOk =
        !q ||
        (item.title || "").toLowerCase().includes(q) ||
        (item.summary || "").toLowerCase().includes(q) ||
        (item.content || "").toLowerCase().includes(q);
      return catOk && textOk;
    });
  }, [items, queryText, selectedCategory]);

  const handleRegister = async (eventItem) => {
    if (!user?.uid || busyEventId) return;
    setBusyEventId(eventItem.id);
    try {
      const registration = await registerForEvent({
        event: eventItem,
        engineer: {
          id: user.uid,
          fullName: profile?.fullName || user.displayName || user.email,
          email: user.email,
          syndicateId: profile?.syndicateId || "—",
          division: profile?.division || "—",
          phone: profile?.phone || "—",
        },
      });
      toast.success(`تم تسجيل حضورك وإصدار التذكرة ${registration.ticketCode}`);
      setActiveItem(null);
      setTicketModal(registration);
    } catch (err) {
      toast.error(err?.message || "تعذر تسجيل الحضور حالياً.");
    } finally {
      setBusyEventId("");
    }
  };

  const handleCancelRegistration = async (registration) => {
    if (!user?.uid || !registration?.eventId || busyEventId) return;
    setBusyEventId(registration.eventId);
    try {
      await cancelEventRegistration({ eventId: registration.eventId, uid: user.uid });
      toast.success("تم إلغاء تسجيلك في الفعالية.");
      setTicketModal(null);
    } catch (err) {
      toast.error(err?.message || "تعذر إلغاء التسجيل حالياً.");
    } finally {
      setBusyEventId("");
    }
  };

  const activeRegistration = activeItem ? myRegistrations[activeItem.id] || null : null;
  const activeRegistrable = activeItem ? isEventRegistrable(activeItem) : false;
  const activeCount = activeItem ? eventCounts[activeItem.id] || 0 : 0;
  const activeCapacity = activeItem ? Number(activeItem.capacity || 0) : 0;
  const activeIsFull = activeCapacity > 0 && activeCount >= activeCapacity;

  return (
    <AppShell
      title="الأخبار والفعاليات"
      subtitle="إعلانات وفعاليات نقابة المهندسين بالبحيرة المعتمدة"
    >
      <div className="flex flex-col gap-5 font-body text-on-surface">
        {/* Search & Filter */}
        <div className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-white p-3.5 shadow-[0_2px_10px_-6px_rgba(var(--theme-primary-dark-rgb),0.06)] sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <span
              className="material-symbols-outlined pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[18px] text-ink-muted"
              aria-hidden="true"
            >
              search
            </span>
            <input
              type="text"
              aria-label="بحث في الأخبار والفعاليات"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              className="w-full rounded-xl border border-border-subtle bg-surface py-2.5 pl-3.5 pr-10 text-sm text-on-surface outline-none transition-colors focus:border-primary focus:bg-white focus:ring-2 focus:ring-primary-tint"
            />
          </div>

          <div className="scrollbar-none flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:pb-0">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`min-h-[36px] shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                  selectedCategory === cat
                    ? "bg-primary text-on-primary shadow-sm"
                    : "bg-surface-container-low text-ink-secondary hover:bg-primary-tint hover:text-on-primary-tint"
                }`}
              >
                {cat === "all" ? "الكل" : cat}
              </button>
            ))}
          </div>
        </div>

        {/* Content */}
        {loading ? (
          <CardsSkeletonGrid count={6} columns={3} />
        ) : filtered.length === 0 ? (
          <EmptyStateVisual
            icon="newspaper"
            title="لا توجد أخبار مطابقة حالياً"
            description="تُعرض هنا الأخبار والفعاليات المعتمدة والسارية فقط. جرّب مسح نص البحث أو اختيار تصنيف آخر."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((item) => {
              const pubDate = (item.publishedAt || item.createdAt || "").slice(0, 10) || "—";
              const registrable = isEventRegistrable(item);
              const myReg = myRegistrations[item.id] || null;
              const registeredCount = eventCounts[item.id] || 0;
              const capacity = Number(item.capacity || 0);
              const isFull = capacity > 0 && registeredCount >= capacity;
              const isBusy = busyEventId === item.id;

              return (
                <article
                  key={item.id}
                  className="flex h-full flex-col justify-between gap-4 rounded-2xl border border-border-subtle bg-white p-5 shadow-[0_2px_12px_-6px_rgba(var(--theme-primary-dark-rgb),0.06)] transition-colors hover:border-primary/50 sm:p-6"
                >
                  <div className="flex flex-col gap-2.5">
                    <div className="flex items-start justify-between gap-2.5">
                      <h2 className="font-headline text-[17px] font-bold leading-snug text-on-surface">
                        {item.title}
                      </h2>
                      <span className="shrink-0 rounded-full bg-primary-tint px-2.5 py-0.5 text-[11.5px] font-semibold text-on-primary-tint">
                        {item.category || "خبر"}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-on-surface-variant">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="material-symbols-outlined text-[15px] text-primary"
                          aria-hidden="true"
                        >
                          calendar_today
                        </span>
                        <span dir="ltr" className="tabular-nums font-mono text-[11.5px] text-on-surface">
                          {item.eventDate || pubDate}
                        </span>
                      </span>

                      {registrable && (
                        <span className="tabular-nums inline-flex items-center gap-1 text-primary">
                          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                            groups
                          </span>
                          <span>
                            {capacity > 0
                              ? `${registeredCount} / ${capacity} مقعد`
                              : `${registeredCount} مسجّل`}
                          </span>
                        </span>
                      )}
                    </div>

                    {item.eventLocation && (
                      <p className="inline-flex items-center gap-1 text-xs text-on-surface-variant">
                        <span className="material-symbols-outlined text-[15px] text-primary" aria-hidden="true">
                          location_on
                        </span>
                        <span className="truncate">{item.eventLocation}</span>
                      </p>
                    )}

                    <p className="text-sm leading-relaxed text-ink-secondary">{item.summary}</p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-primary-tint pt-3.5">
                    {registrable ? (
                      myReg ? (
                        <button
                          type="button"
                          onClick={() => setTicketModal(myReg)}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-secondary-container px-3 py-1.5 text-xs font-bold text-on-secondary-container transition-colors hover:bg-secondary hover:text-on-secondary"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                            qr_code_2
                          </span>
                          <span>تذكرة الحضور</span>
                        </button>
                      ) : isFull ? (
                        <span className="inline-flex min-h-[36px] items-center rounded-lg bg-surface-container px-3 py-1.5 text-xs font-semibold text-on-surface-variant">
                          اكتمل العدد
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleRegister(item)}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-on-primary transition-colors hover:bg-primary-container disabled:opacity-60"
                        >
                          <span
                            className={`material-symbols-outlined text-[16px] ${
                              isBusy ? "animate-spin" : ""
                            }`}
                            aria-hidden="true"
                          >
                            {isBusy ? "progress_activity" : "event_available"}
                          </span>
                          <span>سجّل حضوري</span>
                        </button>
                      )
                    ) : (
                      <span className="text-xs font-medium text-on-surface-variant">
                        {item.expiresAt ? (
                          <span className="inline-flex items-center gap-1">
                            <span>سارٍ حتى</span>
                            <span
                              dir="ltr"
                              className="tabular-nums font-mono text-[11.5px] text-on-surface"
                            >
                              {item.expiresAt}
                            </span>
                          </span>
                        ) : (
                          "إعلان عام"
                        )}
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => setActiveItem(item)}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-surface-container-low px-3 py-1.5 text-xs font-semibold text-on-primary-tint transition-colors hover:bg-primary hover:text-on-primary"
                    >
                      <span>التفاصيل</span>
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        arrow_back
                      </span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Article Detail Modal */}
      <ModalDialog
        open={Boolean(activeItem)}
        onClose={() => setActiveItem(null)}
        title={activeItem?.title || ""}
        subtitle={
          activeItem
            ? `${activeItem.category || "خبر"} • تاريخ النشر: ${(
                activeItem.publishedAt ||
                activeItem.createdAt ||
                ""
              ).slice(0, 10)}${activeItem.approvedBy ? ` • اعتماد: ${activeItem.approvedBy}` : ""}`
            : ""
        }
        size="lg"
        footer={
          activeItem && activeRegistrable ? (
            <div className="flex w-full flex-wrap items-center justify-between gap-2">
              <span className="tabular-nums text-xs font-semibold text-on-surface-variant">
                {activeCapacity > 0
                  ? `المقاعد المحجوزة: ${activeCount} من ${activeCapacity}`
                  : `إجمالي المسجلين: ${activeCount}`}
              </span>
              {activeRegistration ? (
                <button
                  type="button"
                  onClick={() => {
                    const reg = activeRegistration;
                    setActiveItem(null);
                    setTicketModal(reg);
                  }}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-secondary px-4 py-2 text-xs font-semibold text-on-secondary hover:opacity-95"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    qr_code_2
                  </span>
                  <span>عرض تذكرة QR</span>
                </button>
              ) : activeIsFull ? (
                <span className="rounded-lg bg-surface-container px-3 py-1.5 text-xs font-semibold text-on-surface-variant">
                  اكتمل العدد المتاح
                </span>
              ) : (
                <button
                  type="button"
                  disabled={busyEventId === activeItem.id}
                  onClick={() => handleRegister(activeItem)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-on-primary hover:bg-primary-container disabled:opacity-60"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    event_available
                  </span>
                  <span>سجّل حضوري وأصدر التذكرة</span>
                </button>
              )}
            </div>
          ) : null
        }
      >
        {activeItem && (
          <div className="flex flex-col gap-4 font-body text-on-surface">
            {(activeItem.eventDate || activeItem.eventLocation) && (
              <div className="flex flex-wrap gap-3 rounded-xl border border-outline-variant bg-surface p-3 text-xs font-semibold text-on-surface">
                {activeItem.eventDate && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">
                      event
                    </span>
                    <span dir="ltr" className="tabular-nums font-mono">
                      {activeItem.eventDate}
                    </span>
                  </span>
                )}
                {activeItem.eventLocation && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">
                      location_on
                    </span>
                    <span>{activeItem.eventLocation}</span>
                  </span>
                )}
              </div>
            )}
            <p className="rounded-xl bg-surface-container-low p-4 text-sm font-semibold leading-relaxed text-on-primary-tint">
              {activeItem.summary}
            </p>
            <div className="whitespace-pre-line text-[15px] leading-loose text-ink-secondary">
              {activeItem.content || activeItem.summary}
            </div>
          </div>
        )}
      </ModalDialog>

      {/* Instant QR Attendance Ticket Modal */}
      <ModalDialog
        open={Boolean(ticketModal)}
        onClose={() => setTicketModal(null)}
        title="تذكرة حضور إلكترونية"
        subtitle={ticketModal?.eventTitle || ""}
        size="sm"
      >
        {ticketModal && (
          <div className="flex flex-col items-center gap-4 py-1 text-center font-body text-on-surface">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                ticketModal.status === "checked_in"
                  ? "bg-secondary-container text-on-secondary-container"
                  : "bg-primary-tint text-on-primary-tint"
              }`}
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                {ticketModal.status === "checked_in" ? "verified" : "confirmation_number"}
              </span>
              <span>
                {ticketModal.status === "checked_in" ? "تم تأكيد الحضور" : "تسجيل مؤكد"}
              </span>
            </span>

            <div
              ref={qrWrapperRef}
              className="rounded-2xl border border-outline-variant bg-white p-4 shadow-sm"
            >
              <QRCodeSVG
                value={`BEHEIRA-EVT|${ticketModal.ticketCode}|${ticketModal.syndicateId}|${ticketModal.eventId}`}
                size={184}
                level="M"
                fgColor={THEME_COLORS["on-primary-tint"]}
              />
            </div>

            <div className="w-full rounded-xl border border-outline-variant bg-surface-container-low p-3.5 text-right">
              <div className="flex items-center justify-between gap-2 border-b border-outline-variant/60 pb-2">
                <span className="text-xs text-on-surface-variant">كود التذكرة</span>
                <span dir="ltr" className="tabular-nums font-mono text-sm font-bold text-primary">
                  {ticketModal.ticketCode}
                </span>
              </div>
              <div className="mt-2 flex flex-col gap-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-on-surface-variant">المهندس</span>
                  <span className="font-semibold text-on-surface">{ticketModal.engineerName}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-on-surface-variant">رقم القيد</span>
                  <span dir="ltr" className="tabular-nums font-mono font-semibold">
                    {ticketModal.syndicateId}
                  </span>
                </div>
                {ticketModal.eventDate && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-on-surface-variant">الموعد</span>
                    <span dir="ltr" className="tabular-nums font-mono font-semibold">
                      {ticketModal.eventDate}
                    </span>
                  </div>
                )}
                {ticketModal.eventLocation && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-on-surface-variant">المكان</span>
                    <span className="truncate font-semibold">{ticketModal.eventLocation}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="no-print flex w-full flex-col gap-2">
              <div className="flex w-full gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-semibold text-on-primary hover:bg-primary-container"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    picture_as_pdf
                  </span>
                  <span>حفظ التذكرة PDF</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadQrPng}
                  className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-outline-variant bg-surface px-3 py-2 text-xs font-semibold text-on-surface hover:border-primary hover:text-primary"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    download
                  </span>
                  <span>حفظ صورة QR</span>
                </button>
              </div>

              {ticketModal.status !== "checked_in" && (
                <button
                  type="button"
                  disabled={busyEventId === ticketModal.eventId}
                  onClick={() => handleCancelRegistration(ticketModal)}
                  className="inline-flex min-h-[38px] w-full items-center justify-center gap-1 rounded-xl border border-error/35 bg-error-container/40 px-3 py-1.5 text-xs font-semibold text-on-error-container hover:bg-error-container disabled:opacity-60"
                >
                  <span>إلغاء التسجيل</span>
                </button>
              )}
            </div>
          </div>
        )}
      </ModalDialog>

      {/* Dedicated Print / Save-as-PDF Ticket Sheet (prints ONLY the QR ticket, never the page behind it) */}
      {ticketModal &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="print-ticket-sheet" dir="rtl">
            <div className="flex w-full max-w-[420px] flex-col items-center gap-5 rounded-2xl border-2 border-primary bg-white p-8 text-center font-body text-on-surface">
              <div className="flex flex-col gap-1 border-b border-outline-variant pb-4 text-center">
                <p className="font-headline text-base font-bold text-primary">
                  نقابة المهندسين الفرعية بالبحيرة
                </p>
                <p className="font-label text-xs font-semibold text-on-surface-variant">
                  تذكرة حضور إلكترونية
                </p>
                <h1 className="mt-1 font-headline text-lg font-bold text-on-surface">
                  {ticketModal.eventTitle}
                </h1>
              </div>

              <div className="rounded-2xl border border-outline-variant bg-white p-4">
                <QRCodeSVG
                  value={`BEHEIRA-EVT|${ticketModal.ticketCode}|${ticketModal.syndicateId}|${ticketModal.eventId}`}
                  size={220}
                  level="M"
                  fgColor={THEME_COLORS["on-primary-tint"]}
                />
              </div>

              <div className="w-full rounded-xl border border-outline-variant bg-surface-container-low p-4 text-right text-sm">
                <div className="flex items-center justify-between gap-2 border-b border-outline-variant/60 pb-2.5">
                  <span className="text-on-surface-variant">كود التذكرة</span>
                  <span dir="ltr" className="tabular-nums font-mono text-base font-bold text-primary">
                    {ticketModal.ticketCode}
                  </span>
                </div>
                <div className="mt-2.5 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-on-surface-variant">المهندس</span>
                    <span className="font-semibold text-on-surface">{ticketModal.engineerName}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-on-surface-variant">رقم القيد</span>
                    <span dir="ltr" className="tabular-nums font-mono font-semibold">
                      {ticketModal.syndicateId}
                    </span>
                  </div>
                  {ticketModal.eventDate && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-on-surface-variant">الموعد</span>
                      <span dir="ltr" className="tabular-nums font-mono font-semibold">
                        {ticketModal.eventDate}
                      </span>
                    </div>
                  )}
                  {ticketModal.eventLocation && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-on-surface-variant">المكان</span>
                      <span className="font-semibold">{ticketModal.eventLocation}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </AppShell>
  );
}
