"use client";

import { useMemo } from "react";
import { format, isToday, isTomorrow, addDays, startOfDay, isEqual } from "date-fns";
import { motion, AnimatePresence } from "framer-motion";
import { fr } from "date-fns/locale";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Phone, Calendar as CalendarIcon, Building2, User } from "lucide-react";

interface Lead {
    id: number;
    name: string;
    phone: string;
    email: string | null;
    company: string | null;
    notes: string | null;
    status: string;
    next_call_date: string | null;
    created_at: string;
    updated_at: string;
}

interface GanttViewProps {
    leads: Lead[];
    onSelectLead: (lead: Lead) => void;
}

export default function GanttView({ leads, onSelectLead }: GanttViewProps) {
    // Group leads by date (Memoized)
    const { leadsByDate, unscheduledLeads } = useMemo(() => {
        const today = startOfDay(new Date());
        const days = Array.from({ length: 14 }, (_, i) => addDays(today, i));

        const grouped = days.map(day => {
            const leadsForDay = leads.filter(lead => {
                if (!lead.next_call_date) return false;
                return isEqual(startOfDay(new Date(lead.next_call_date)), day);
            });
            return { day, leads: leadsForDay };
        });

        const unscheduled = leads.filter(lead => !lead.next_call_date);

        return {
            days,
            leadsByDate: grouped,
            unscheduledLeads: unscheduled
        };
    }, [leads]);

    const getDayLabel = (date: Date) => {
        if (isToday(date)) return "AUJOURD'HUI";
        if (isTomorrow(date)) return "DEMAIN";
        return format(date, "EEEE d MMM", { locale: fr }).toUpperCase();
    };

    return (
        <div className="w-full h-full">
            <ScrollArea className="w-full whitespace-nowrap rounded-[32px] border border-[#E6E8E4] bg-white shadow-2xl shadow-[#0F1110]/5 overflow-hidden">
                <div className="flex w-max p-8 gap-8 min-h-[600px]">
                    {/* Unscheduled / ASAP Column */}
                    <div className="flex w-[320px] shrink-0 flex-col gap-6">
                        <div className="sticky top-0 z-10 bg-[#0F1110] rounded-[24px] p-6 shadow-xl relative overflow-hidden group">
                            <div className="absolute top-0 right-0 w-16 h-16 bg-[#D9F06B]/10 rounded-full -mr-8 -mt-8 blur-xl" />
                            <div className="flex items-center justify-between">
                                <h3 className="text-[10px] font-black tracking-[0.2em] text-[#D9F06B] uppercase">
                                    À PLANIFIER / ASAP
                                </h3>
                                <div className="h-2 w-2 rounded-full bg-[#D9F06B] animate-pulse" />
                            </div>
                            <p className="text-2xl font-black text-white mt-2 leading-none">{unscheduledLeads.length}</p>
                            <p className="text-[10px] font-bold text-white/40 uppercase tracking-widest mt-1">Prospects en attente</p>
                        </div>
                        <div className="flex flex-col gap-4">
                            <AnimatePresence>
                                {unscheduledLeads.map(lead => (
                                    <motion.div
                                        key={lead.id}
                                        layout
                                        initial={{ opacity: 0, scale: 0.98, y: 10 }}
                                        animate={{ opacity: 1, scale: 1, y: 0 }}
                                        exit={{ opacity: 0, scale: 0.98, y: 10 }}
                                        transition={{ duration: 0.2 }}
                                    >
                                        <LeadCard lead={lead} onClick={() => onSelectLead(lead)} />
                                    </motion.div>
                                ))}
                            </AnimatePresence>
                        </div>
                    </div>

                    {/* Timeline Columns */}
                    {leadsByDate.map(({ day, leads: dayLeads }) => {
                        const isDayToday = isToday(day);
                        return (
                            <div key={day.toISOString()} className={`flex w-[320px] shrink-0 flex-col gap-6 ${isDayToday ? "scale-100" : "opacity-70 grayscale-[0.5] hover:opacity-100 hover:grayscale-0 transition-all"}`}>
                                <div className={`sticky top-0 z-10 rounded-[24px] p-6 border ${isDayToday ? "bg-white border-[#0F1110] shadow-xl" : "bg-[#F4F5F3] border-[#E6E8E4] shadow-sm"} transition-all`}>
                                    <h3 className={`text-[10px] font-black tracking-[0.2em] uppercase ${isDayToday ? "text-[#0F1110]" : "text-[#6B6F6D]"}`}>
                                        {getDayLabel(day)}
                                    </h3>
                                    <div className="flex items-baseline gap-2 mt-2">
                                        <span className={`text-2xl font-black ${isDayToday ? "text-[#0F1110]" : "text-[#0F1110]/50"}`}>{dayLeads.length}</span>
                                        <span className="text-[10px] font-bold text-[#6B6F6D] uppercase tracking-widest">{dayLeads.length > 1 ? "Rappels" : "Rappel"}</span>
                                    </div>
                                    {isDayToday && <div className="absolute bottom-[-1px] left-1/2 -translate-x-1/2 w-8 h-1 bg-[#D9F06B] rounded-full" />}
                                </div>
                                <div className="flex flex-col gap-4 px-1">
                                    <AnimatePresence>
                                        {dayLeads.map(lead => (
                                            <motion.div
                                                key={lead.id}
                                                layout
                                                initial={{ opacity: 0, scale: 0.98, y: 10 }}
                                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                                exit={{ opacity: 0, scale: 0.98, y: 10 }}
                                                transition={{ duration: 0.2 }}
                                            >
                                                <LeadCard lead={lead} onClick={() => onSelectLead(lead)} highlight={isDayToday} />
                                            </motion.div>
                                        ))}
                                    </AnimatePresence>
                                    {dayLeads.length === 0 && (
                                        <div className="h-32 rounded-[24px] border-2 border-dashed border-[#E6E8E4] flex flex-col items-center justify-center opacity-30 group hover:opacity-100 transition-opacity">
                                            <CalendarIcon className="w-6 h-6 mb-2 text-[#6B6F6D]" />
                                            <p className="text-[10px] font-black uppercase tracking-widest text-[#6B6F6D]">Repos total</p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
                <ScrollBar orientation="horizontal" className="h-3" />
            </ScrollArea>
        </div>
    );
}

function LeadCard({ lead, onClick, highlight = false }: { lead: Lead; onClick: () => void; highlight?: boolean }) {
    return (
        <Card
            className={`cursor-pointer border-[#E6E8E4] rounded-[24px] p-5 space-y-4 hover:border-[#0F1110] transition-all hover:shadow-2xl hover:shadow-[#0F1110]/5 active:scale-[0.98] group relative bg-white overflow-hidden`}
            onClick={onClick}
        >
            <div className="absolute top-0 right-0 w-16 h-16 bg-[#F4F5F3] rounded-full -mr-8 -mt-8 opacity-0 group-hover:opacity-100 transition-opacity" />

            <div className="flex items-start justify-between gap-4 relative z-10">
                <div className="flex flex-col min-w-0">
                    <span className="text-sm font-black text-[#0F1110] truncate group-hover:text-[#0F1110] transition-colors leading-tight">
                        {lead.name}
                    </span>
                    {lead.company && (
                        <div className="flex items-center gap-1.5 mt-1">
                            <Building2 className="w-3 h-3 text-[#6B6F6D]/50" />
                            <span className="text-[10px] font-bold text-[#6B6F6D] truncate uppercase tracking-[0.05em]">{lead.company}</span>
                        </div>
                    )}
                </div>
                <Badge className={`${highlight ? "bg-[#D9F06B] text-[#0F1110]" : "bg-[#F4F5F3] text-[#6B6F6D]"} border-none text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full flex-shrink-0 shadow-sm`}>
                    {lead.status}
                </Badge>
            </div>

            <div className="flex items-center gap-4 text-[10px] font-black text-[#0F1110]/40 group-hover:text-[#0F1110] transition-colors relative z-10">
                <div className="flex items-center gap-2">
                    <Phone className="w-3 h-3 text-[#D9F06B]" />
                    <span className="tracking-wide">{lead.phone}</span>
                </div>
            </div>

            {lead.notes && (
                <div className="pt-3 border-t border-[#F4F5F3] relative z-10">
                    <p className="text-[10px] text-[#6B6F6D] line-clamp-2 leading-relaxed font-medium italic opacity-60 group-hover:opacity-100 transition-opacity">
                        "{lead.notes.split('\n')[0]}"
                    </p>
                </div>
            )}

            {/* Micro-interaction detail */}
            <div className="absolute bottom-2 right-4 flex gap-1 opacity-0 group-hover:opacity-100 transition-all translate-x-4 group-hover:translate-x-0">
                <div className="h-1 w-1 rounded-full bg-[#0F1110]" />
                <div className="h-1 w-1 rounded-full bg-[#0F1110]/50" />
                <div className="h-1 w-1 rounded-full bg-[#0F1110]/20" />
            </div>
        </Card>
    );
}
