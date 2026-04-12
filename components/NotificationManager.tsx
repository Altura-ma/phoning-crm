"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Bell, X, PhoneCall } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { formatDistanceToNow, differenceInMinutes, isFuture } from "date-fns";
import { fr } from "date-fns/locale";

interface Task {
    id: number;
    title: string;
    deadline: string;
    status: string;
    lead?: {
        id: number;
        name: string;
    };
}

interface NotificationManagerProps {
    onOpenLead: (lead: any) => void;
}

export default function NotificationManager({ onOpenLead }: NotificationManagerProps) {
    const [activeToast, setActiveToast] = useState<Task | null>(null);
    const notifiedIds = useRef<Set<number>>(new Set());

    const playNotificationSound = () => {
        try {
            const AudioContext = (window as any).AudioContext || (window as any).webkitAudioContext;
            if (!AudioContext) return;
            const ctx = new AudioContext();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();

            osc.type = "sine";
            osc.frequency.setValueAtTime(440, ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.1);

            gain.gain.setValueAtTime(0.1, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.5);

            osc.connect(gain);
            gain.connect(ctx.destination);

            osc.start();
            osc.stop(ctx.currentTime + 0.5);
        } catch (e) {
            console.error("Audio beep failed:", e);
        }
    };

    const checkTasks = useCallback(async () => {
        try {
            const res = await fetch("/api/tasks");
            const tasks = await res.json();

            if (!res.ok) {
                console.warn(`Check tasks failed with status ${res.status}`, tasks);
                return;
            }

            if (!Array.isArray(tasks)) {
                console.warn("Check tasks notification: response is not an array", tasks);
                return;
            }

            const now = new Date();
            const dueSoonTask = tasks.find(t => {
                if (t.status === "Terminé" || notifiedIds.current.has(t.id)) return false;
                const deadline = new Date(t.deadline);
                const diff = differenceInMinutes(deadline, now);
                return diff <= 5 && diff > 0 && isFuture(deadline);
            });

            if (dueSoonTask) {
                setActiveToast(dueSoonTask);
                notifiedIds.current.add(dueSoonTask.id);
                playNotificationSound();

                // Auto hide after 10s
                setTimeout(() => setActiveToast(null), 10000);
            }
        } catch (e) {
            console.error("Check tasks notification error:", e);
        }
    }, [playNotificationSound]);

    useEffect(() => {
        const interval = setInterval(checkTasks, 60000); // Check every minute
        return () => clearInterval(interval);
    }, [checkTasks]);

    return (
        <div className="fixed bottom-8 right-8 z-[100] flex flex-col gap-4 pointer-events-none">
            <AnimatePresence>
                {activeToast && (
                    <motion.div
                        initial={{ opacity: 0, y: 50, scale: 0.9 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.2 } }}
                        className="pointer-events-auto w-80 bg-[#0F1110] text-white rounded-[32px] p-6 shadow-2xl border border-white/10 relative overflow-hidden"
                    >
                        <div className="absolute top-0 right-0 w-32 h-32 bg-[#D9F06B]/5 rounded-full -mr-16 -mt-16 blur-2xl animate-pulse" />

                        <div className="flex items-start justify-between relative z-10 mb-4">
                            <div className="w-10 h-10 rounded-2xl bg-[#D9F06B] flex items-center justify-center shadow-lg shadow-[#D9F06B]/20">
                                <PhoneCall className="w-5 h-5 text-[#0F1110]" />
                            </div>
                            <button
                                onClick={() => setActiveToast(null)}
                                className="p-2 hover:bg-white/5 rounded-full transition-colors text-white/40"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="space-y-1 relative z-10">
                            <p className="text-[10px] font-black uppercase tracking-widest text-[#D9F06B]">Rappel Imminent</p>
                            <h4 className="font-black text-lg leading-tight">
                                {activeToast.lead?.name || activeToast.title}
                            </h4>
                            <p className="text-white/40 text-xs font-medium">
                                Dans environ 5 minutes
                            </p>
                        </div>

                        <button
                            onClick={() => {
                                if (activeToast.lead) onOpenLead(activeToast.lead);
                                setActiveToast(null);
                            }}
                            className="w-full mt-6 bg-white/5 hover:bg-[#D9F06B] hover:text-[#0F1110] text-white py-3 rounded-2xl text-xs font-black transition-all border border-white/5"
                        >
                            VOIR LA FICHE
                        </button>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
