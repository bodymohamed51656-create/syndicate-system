import { Component } from "react";

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error("ErrorBoundary caught render error:", error, info);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-surface p-gutter-md font-body">
        <div className="w-full max-w-md rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-xl text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-error-container text-on-error-container">
            <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
              error_outline
            </span>
          </div>
          <h1 className="mt-gutter-md font-headline text-title-lg text-on-surface">
            حدث خطأ غير متوقع أثناء عرض الصفحة
          </h1>
          <p className="mt-gutter-xs font-body text-body-md leading-relaxed text-on-surface-variant">
            قد يكون السبب انقطاعاً مؤقتاً في الشبكة أو تحديثاً جديداً للمنظومة. يمكنك إعادة تحميل
            الصفحة أو العودة إلى البوابة الرئيسية.
          </p>
          <div className="mt-gutter-lg flex flex-wrap justify-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex min-h-10 items-center justify-center gap-gutter-xs rounded-md bg-primary px-gutter-md font-label text-label-lg text-on-primary transition-colors duration-state-change hover:bg-primary-container"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                refresh
              </span>
              <span>إعادة تحميل الصفحة</span>
            </button>
            <button
              type="button"
              onClick={() => window.location.assign("/")}
              className="inline-flex min-h-10 items-center justify-center gap-gutter-xs rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md font-label text-label-lg text-on-surface transition-colors duration-state-change hover:bg-surface-container-low"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                home
              </span>
              <span>العودة للرئيسية</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
