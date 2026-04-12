"use client";

import * as React from "react";

type ToastType = "default" | "destructive";

interface Toast {
    id: string;
    title?: string;
    description?: string;
    variant?: ToastType;
}

let count = 0;
const genId = () => {
    count = (count + 1) % Number.MAX_SAFE_INTEGER;
    return count.toString();
};

const listeners: Array<(toasts: Toast[]) => void> = [];
let memoryToasts: Toast[] = [];

const dispatch = (toasts: Toast[]) => {
    memoryToasts = toasts;
    listeners.forEach((listener) => {
        listener(toasts);
    });
};

export function toast({ title, description, variant = "default" }: Omit<Toast, "id">) {
    const id = genId();
    const newToast = { id, title, description, variant };

    dispatch([...memoryToasts, newToast]);

    setTimeout(() => {
        dispatch(memoryToasts.filter((t) => t.id !== id));
    }, 5000);

    return id;
}

export function useToast() {
    const [toasts, setToasts] = React.useState<Toast[]>(memoryToasts);

    React.useEffect(() => {
        listeners.push(setToasts);
        return () => {
            const index = listeners.indexOf(setToasts);
            if (index > -1) {
                listeners.splice(index, 1);
            }
        };
    }, [toasts]);

    return {
        toasts,
        toast,
    };
}
