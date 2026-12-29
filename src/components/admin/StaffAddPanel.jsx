import { useState } from "react";
import { ADMIN_ROLE_OPTIONS } from "../../utils/roles";

const INPUT_CLS =
  "min-h-[42px] w-full rounded-lg border border-outline-variant bg-surface px-3 font-body text-body-md text-on-surface outline-none transition-colors focus:border-primary focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary-tint";

export default function StaffAddPanel({ busy, onSubmitCreate }) {
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    password: "",
    role: "committee_editor",
    sendResetLink: true,
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmitCreate(
      {
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        password: form.password,
        role: form.role,
        sendResetLink: form.sendResetLink,
      },
      () => {
        setForm({
          fullName: "",
          email: "",
          password: "",
          role: "committee_editor",
          sendResetLink: true,
        });
      }
    );
  };

  return (
    <section
      aria-label="إضافة موظف إداري جديد"
      className="flex flex-col gap-4 rounded-2xl border border-border-subtle bg-surface-container-lowest p-4 shadow-[0_2px_14px_-8px_rgba(0,38,130,0.08)] sm:p-5"
    >
      <h2 className="flex items-center gap-2 font-headline text-title-md text-on-surface">
        <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
          person_add
        </span>
        <span>إضافة موظف جديد</span>
      </h2>

      <form onSubmit={handleSubmit} autoComplete="off" className="flex flex-col gap-3">
        <div className="grid grid-cols-1 items-end gap-2.5 md:grid-cols-12">
          <div className="flex flex-col gap-1 md:col-span-3">
            <label htmlFor="staff-new-name" className="font-label text-xs text-on-surface-variant">
              الاسم الكامل
            </label>
            <input
              id="staff-new-name"
              type="text"
              required
              autoComplete="off"
              value={form.fullName}
              onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
              placeholder="مثال: أ/ أحمد محمد"
              className={INPUT_CLS}
            />
          </div>

          <div className="flex flex-col gap-1 md:col-span-3">
            <label htmlFor="staff-new-email" className="font-label text-xs text-on-surface-variant">
              البريد الإلكتروني
            </label>
            <input
              id="staff-new-email"
              type="email"
              required
              dir="ltr"
              autoComplete="off"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              placeholder="staff@example.com"
              className={INPUT_CLS}
            />
          </div>

          <div className="flex flex-col gap-1 md:col-span-2">
            <label htmlFor="staff-new-pass" className="font-label text-xs text-on-surface-variant">
              كلمة المرور
            </label>
            <input
              id="staff-new-pass"
              type="password"
              required
              minLength={8}
              dir="ltr"
              autoComplete="new-password"
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
              placeholder="8 أحرف فأكثر"
              className={INPUT_CLS}
            />
          </div>

          <div className="flex flex-col gap-1 md:col-span-2">
            <label htmlFor="staff-new-role" className="font-label text-xs text-on-surface-variant">
              الصلاحية
            </label>
            <select
              id="staff-new-role"
              value={form.role}
              onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
              className={INPUT_CLS}
            >
              {ADMIN_ROLE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-lg bg-primary px-4 font-label text-label-lg text-on-primary transition-colors hover:bg-primary-container disabled:opacity-60"
            >
              <span
                className={`material-symbols-outlined text-[18px] ${busy ? "animate-spin" : ""}`}
                aria-hidden="true"
              >
                {busy ? "progress_activity" : "add"}
              </span>
              <span>إضافة</span>
            </button>
          </div>
        </div>

        <label className="inline-flex w-fit cursor-pointer items-center gap-2 font-label text-xs text-on-surface-variant">
          <input
            type="checkbox"
            checked={form.sendResetLink}
            onChange={(e) => setForm((f) => ({ ...f, sendResetLink: e.target.checked }))}
            className="h-4 w-4 accent-primary"
          />
          <span>إرسال رابط تعيين كلمة مرور خاصة لبريد الموظف</span>
        </label>
      </form>
    </section>
  );
}
