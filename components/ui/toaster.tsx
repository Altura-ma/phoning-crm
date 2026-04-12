"use client";

import { useToast } from "@/hooks/use-toast";
import { X, CheckCircle, AlertCircle } from "lucide-react";

export function Toaster() {
    const { toasts } = useToast();

    return (
        <div className="fixed bottom-0 right-0 z-[100] flex p-4 flex-col gap-2 w-full max-w-[420px] pointer-events-none">
            {toasts.map((toast) => (
                <div
                    key={toast.id}
                    className={`pointer-events-auto relative flex w-full items-center justify-between space-x-4 overflow-hidden rounded-xl border p-4 pr-8 shadow-lg transition-all animate-in slide-in-from-bottom-full sm:slide-in-from-right-full duration-300 ${toast.variant === "destructive"
                            ? "bg-destructive text-destructive-foreground border-destructive/50"
                            : "bg-card/90 backdrop-blur-md text-card-foreground border-border/50"
                        }`}
                >
                    <div className="grid gap-1">
                        {toast.title && <div className="text-sm font-semibold">{toast.title}</div>}
                        {toast.description && (
                            <div className="text-xs opacity-90">{toast.description}</div>
                        )}
                    </div>
                    <div className="flex h-4 w-4 shrink-0 items-center justify-center rounded-md opacity-50 transition-opacity hover:opacity-100">
                        {toast.variant === "destructive" ? <AlertCircle className="h-4 w-4" /> : <CheckCircle className="h-4 w-4 text-emerald-500" />}
                    </div>
                </div>
            ))}
        </div>
    );
}
