import type { ReactNode } from "react";

export function Modal({
  title,
  onClose,
  children,
  footer,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-tinta/40 sm:items-center">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto border-t border-linha bg-papel-alto p-5 sm:rounded-sm sm:border">
        <div className="mb-4 flex items-center justify-between border-b border-linha pb-3">
          <h2 className="font-serif text-lg italic text-tinta">{title}</h2>
          <button onClick={onClose} className="text-tinta-suave hover:text-tinta" aria-label="Fechar">
            ✕
          </button>
        </div>
        <div className="space-y-4">{children}</div>
        {footer && <div className="mt-5 flex justify-end gap-2 border-t border-linha pt-4">{footer}</div>}
      </div>
    </div>
  );
}
