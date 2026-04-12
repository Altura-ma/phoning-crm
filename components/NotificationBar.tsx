"use client";

import { useState, useEffect, useCallback } from "react";
import { formatDistanceToNow, isPast } from "date-fns";
import { fr } from "date-fns/locale";
import { Bell, ArrowRight, Clock, Phone } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface Task {
    id: number;
    title: string;
    deadline: string;
    status: string;
    lead?: {
        id: number;
        name: string;
        company: string | null;
    };
}

interface NotificationBarProps {
    onSelectLead: (lead: any) => void;
}

export default function NotificationBar({ onSelectLead }: NotificationBarProps) {
    const [nextTask, setNextTask] = useState<Task | null>(null);

    const fetchNextTask = useCallback(async () => {
        try {
            const res = await fetch("/api/tasks");
            const data = await res.json();
            if (Array.isArray(data)) {
                // Priority 1: Any task specifically "En cours"
                const inProgress = data.find(t => t.status === "En cours");
                if (inProgress) {
                    setNextTask(inProgress);
                    return;
                }

                // Priority 2: Next upcoming task
                const upcoming = data
                    .filter(t => t.status !== "Terminé" && !isPast(new Date(t.deadline)))
                    .sort((a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime())[0];
                setNextTask(upcoming || null);
            }
        } catch (e) {
            console.error("Fetch next task failed:", e);
        }
    }, []);

    useEffect(() => {
        fetchNextTask();
        const interval = setInterval(fetchNextTask, 30000); // Update every 30s
        return () => clearInterval(interval);
    }, [fetchNextTask]);

    if (!nextTask) return null;

    const isFocus = nextTask.status === "En cours";
    const deadline = new Date(nextTask.deadline);
    const timeUntil = formatDistanceToNow(deadline, { locale: fr, addSuffix: true });

    return (
        <AnimatePresence>
            <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className={`${isFocus ? "bg-[#D9F06B] border-b border-[#D9F06B]" : "bg-[#0F1110] border-b border-white/5"} overflow-hidden transition-colors duration-500`}
            >
                <div className="max-w-7xl mx-auto px-8 py-2.5 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full ${isFocus ? "bg-[#0F1110] text-[#D9F06B]" : "bg-[#D9F06B]/10 text-[#D9F06B] border border-[#D9F06B]/20"} text-[10px] font-black uppercase tracking-widest`}>
                            {isFocus ? <Phone className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                            {isFocus ? "MODE FOCUS" : "PROCHAIN RAPPEL"}
                        </div>
                        <p className={`${isFocus ? "text-[#0F1110]" : "text-white/80"} text-xs font-bold truncate`}>
                            {nextTask.lead?.name || nextTask.title}
                            <span className={`${isFocus ? "text-[#0F1110]/40" : "text-white/40"} ml-2 font-medium`}>
                                {isFocus ? "Appel en cours..." : `prévu ${timeUntil}`}
                            </span>
                        </p>
                    </div>

                    <div className="flex items-center gap-4">
                        <button
                            onClick={() => nextTask.lead && onSelectLead(nextTask.lead)}
                            className={`flex items-center gap-2 group whitespace-nowrap px-3 py-1 rounded-lg transition-colors ${isFocus ? "bg-[#0F1110]/5 hover:bg-[#0F1110]/10" : ""}`}
                        >
                            <span className={`text-[10px] font-black uppercase tracking-widest ${isFocus ? "text-[#0F1110]" : "text-[#D9F06B]"} group-hover:underline`}>
                                {isFocus ? "Noter appel" : "Ouvrir fiche"}
                            </span>
                            <ArrowRight className={`w-3 h-3 ${isFocus ? "text-[#0F1110]" : "text-[#D9F06B]"} transition-transform group-hover:translate-x-0.5`} />
                        </button>
                    </div>
                </div>
            </motion.div>
        </AnimatePresence>
    );
}
