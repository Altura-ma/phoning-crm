"use client";
import { useState } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
    Users,
    PhoneCall,
    Target,
    MessageSquareOff,
    TrendingUp,
    PieChart,
    Calendar as CalendarIcon,
    X,
    ArrowUpRight
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface AnalyticsData {
    totalLeads: number;
    totalProcessed: number;
    rdvObtenu: number;
    nrpCount: number;
    statsByStatus: Record<string, number>;
    transformationRate: number;
    leads?: any[]; // The leads are now returned by the API
}

interface AnalyticsViewProps {
    data: AnalyticsData;
    range: string;
    onRangeChange: (range: string) => void;
    onSelectLead: (lead: any) => void;
}

export default function AnalyticsView({ data, range, onRangeChange, onSelectLead }: AnalyticsViewProps) {
    const [drillDownData, setDrillDownData] = useState<{ title: string; leads: any[] } | null>(null);
    const statusLabels: Record<string, string> = {
        new: "Nouveaux",
        NRP: "Non répondus",
        "Message vocal laissé": "Messages vocaux",
        Rappeler: "À rappeler",
        "Call passé": "Appels passés",
        "RDV obtenu": "RDV obtenus",
        "Déjà client": "Déjà clients",
        "Mauvais numéro": "Mauvais numéros",
        "Pas intéressé": "Pas intéressés",
    };

    const statusColors: Record<string, string> = {
        new: "bg-[#D9F06B]/40",
        NRP: "bg-red-500/60",
        "Message vocal laissé": "bg-yellow-500/60",
        Rappeler: "bg-purple-500/60",
        "Call passé": "bg-cyan-500/60",
        "RDV obtenu": "bg-[#D9F06B]",
        "Déjà client": "bg-emerald-500",
        "Mauvais numéro": "bg-rose-600",
        "Pas intéressé": "bg-slate-400",
    };

    return (
        <div className="space-y-8 pb-12">
            {/* Filters - Bento Style */}
            <div className="flex items-center gap-2 bg-white p-1.5 rounded-2xl border border-[#E6E8E4] w-fit shadow-sm">
                {[
                    { id: "week", label: "Cette semaine" },
                    { id: "month", label: "Ce mois" },
                    { id: "all", label: "Tout" },
                ].map((r) => (
                    <button
                        key={r.id}
                        onClick={() => onRangeChange(r.id)}
                        className={`text-[10px] font-black uppercase tracking-widest px-6 py-2 rounded-xl transition-all duration-300 ${range === r.id
                            ? "bg-[#0F1110] text-white shadow-lg"
                            : "text-[#6B6F6D] hover:text-[#0F1110] hover:bg-[#F4F5F3]"
                            }`}
                    >
                        {r.label}
                    </button>
                ))}
            </div>

            {/* Grid Stats - Bento Bento */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <MetricCard
                    title="Prospects"
                    value={data.totalLeads}
                    icon={<Users className="w-5 h-5 text-[#0F1110]" />}
                    description="Base de données active"
                    trend="+12%"
                />
                <MetricCard
                    title="Activités"
                    value={data.totalProcessed}
                    icon={<PhoneCall className="w-5 h-5 text-[#0F1110]" />}
                    description="Appels & Relances"
                    trend="+5%"
                />
                <MetricCard
                    title="RDV Fixés"
                    value={data.rdvObtenu}
                    icon={<Target className="w-5 h-5 text-[#0F1110]" />}
                    description="Cliquer pour voir la liste"
                    isPositive
                    trend="+18%"
                    onClick={() => setDrillDownData({
                        title: "RDV Fixés",
                        leads: (data.leads || []).filter(l => l.status === "RDV obtenu")
                    })}
                />
                <MetricCard
                    title="Performance"
                    value={`${data.transformationRate.toFixed(1)}%`}
                    icon={<TrendingUp className="w-5 h-5 text-[#0F1110]" />}
                    description="Taux de conversion"
                    isPositive
                    trend="+2.4%"
                />
            </div>

            <DrillDownModal 
                data={drillDownData} 
                onClose={() => setDrillDownData(null)} 
                onSelectLead={onSelectLead}
            />

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Status Distribution - Bento Card */}
                <Card className="lg:col-span-2 bg-white rounded-3xl border border-[#E6E8E4] shadow-sm overflow-hidden">
                    <CardHeader className="p-8 pb-4 border-b border-[#F4F5F3]">
                        <CardTitle className="text-sm font-black uppercase tracking-widest text-[#0F1110] flex items-center gap-3">
                            <div className="w-2 h-2 rounded-full bg-[#D9F06B]" />
                            Répartition Opérationnelle
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="p-8">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-12 gap-y-8">
                            {Object.entries(data.statsByStatus).sort((a, b) => b[1] - a[1]).map(([status, count]) => (
                                <button 
                                    key={status} 
                                    className="group flex flex-col gap-2 text-left"
                                    onClick={() => setDrillDownData({
                                        title: statusLabels[status] || status,
                                        leads: (data.leads || []).filter(l => l.status === status)
                                    })}
                                >
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-bold text-[#6B6F6D] group-hover:text-[#0F1110] transition-colors">
                                            {statusLabels[status] || status}
                                        </span>
                                        <span className="text-xs font-black text-[#0F1110] bg-[#F4F5F3] px-2 py-0.5 rounded-lg border border-[#E6E8E4] group-hover:bg-[#D9F06B] transition-all">
                                            {count}
                                        </span>
                                    </div>
                                    <div className="h-1.5 w-full bg-[#F4F5F3] rounded-full overflow-hidden">
                                        <motion.div
                                            initial={{ width: 0 }}
                                            animate={{ width: `${(count / data.totalLeads) * 100}%` }}
                                            transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
                                            className={`h-full ${statusColors[status] || "bg-[#0F1110]"} group-hover:opacity-100 transition-all`}
                                        />
                                    </div>
                                </button>
                            ))}
                        </div>
                    </CardContent>
                </Card>

                {/* Focus Card - Bento Dark Style Overlay */}
                <Card className="bg-[#0F1110] rounded-3xl border border-white/10 shadow-2xl relative overflow-hidden group">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-[#D9F06B]/10 rounded-full -mr-16 -mt-16 blur-3xl group-hover:bg-[#D9F06B]/20 transition-all duration-700" />
                    <CardHeader className="p-8 pb-4">
                        <div className="flex items-center justify-between mb-2">
                            <h3 className="text-[10px] font-black uppercase tracking-widest text-[#D9F06B]">
                                Focus Analytics
                            </h3>
                            <div className="p-2 rounded-xl bg-white/5 border border-white/10">
                                <CalendarIcon className="w-4 h-4 text-[#D9F06B]" />
                            </div>
                        </div>
                        <p className="text-2xl font-black text-white leading-tight">Performances du mois</p>
                    </CardHeader>
                    <CardContent className="p-8 space-y-8">
                        <div className="flex items-end justify-between border-b border-white/10 pb-6">
                            <div className="space-y-1">
                                <p className="text-[10px] text-white/40 uppercase font-black tracking-widest">Leads non-répondus</p>
                                <div className="flex items-baseline gap-2">
                                    <p className="text-4xl font-black text-white">{data.nrpCount}</p>
                                    <span className="text-xs font-bold text-red-400">-{((data.nrpCount / data.totalLeads) * 100).toFixed(0)}%</span>
                                </div>
                            </div>
                            <div className="w-14 h-14 bg-white/5 rounded-2xl flex items-center justify-center border border-white/10 group-hover:border-[#D9F06B]/30 transition-all">
                                <MessageSquareOff className="w-7 h-7 text-[#D9F06B]" />
                            </div>
                        </div>

                        <div className="space-y-4">
                            <div>
                                <div className="flex items-center justify-between mb-3 text-[10px] font-black uppercase tracking-widest">
                                    <span className="text-white/40">Indice de conversion</span>
                                    <span className="text-[#D9F06B]">{data.transformationRate > 20 ? "Excellent" : "Améliorable"}</span>
                                </div>
                                <div className="flex items-center gap-1.5 h-1">
                                    {Array.from({ length: 12 }).map((_, i) => (
                                        <div
                                            key={i}
                                            className={`h-full flex-1 rounded-full transition-all duration-500 delay-[${i * 50}ms] ${i < Math.round(data.transformationRate / 8.3)
                                                ? "bg-[#D9F06B]"
                                                : "bg-white/10"
                                                }`}
                                        />
                                    ))}
                                </div>
                                <p className="text-[10px] text-white/30 mt-4 leading-relaxed font-medium">
                                    * L'indice est calculé sur le ratio engagements / transformations directes sur la période.
                                </p>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}

function MetricCard({
    title,
    value,
    icon,
    description,
    trend,
    isPositive,
    onClick
}: {
    title: string;
    value: string | number;
    icon: React.ReactNode;
    description: string;
    trend?: string;
    isPositive?: boolean;
    onClick?: () => void;
}) {
    const CardWrapper = onClick ? 'button' : 'div';
    
    return (
        <Card 
            className={`bg-white rounded-3xl border border-[#E6E8E4] shadow-sm hover:shadow-md transition-all duration-300 group overflow-hidden text-left w-full h-full ${onClick ? 'cursor-pointer' : ''}`}
            onClick={onClick}
        >
            <CardHeader className="p-6 pb-2 flex flex-row items-center justify-between">
                <CardTitle className="text-[10px] font-black text-[#6B6F6D] uppercase tracking-widest">
                    {title}
                </CardTitle>
                <div className="w-10 h-10 bg-[#F4F5F3] rounded-xl flex items-center justify-center group-hover:bg-[#D9F06B] transition-all duration-300 border border-[#E6E8E4] group-hover:border-[#D9F06B]">
                    {icon}
                </div>
            </CardHeader>
            <CardContent className="p-6 pt-2">
                <div className="flex items-baseline gap-2 mb-1">
                    <div className="text-3xl font-black text-[#0F1110] tracking-tighter">{value}</div>
                    {trend && (
                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${isPositive ? "bg-emerald-500/10 text-emerald-600" : "bg-red-500/10 text-red-600"}`}>
                            {trend}
                        </span>
                    )}
                </div>
                <p className="text-[10px] text-[#6B6F6D] font-bold tracking-tight">
                    {description}
                </p>
            </CardContent>
        </Card>
    );
}

function DrillDownModal({ 
    data, 
    onClose, 
    onSelectLead 
}: { 
    data: { title: string; leads: any[] } | null; 
    onClose: () => void;
    onSelectLead: (lead: any) => void;
}) {
    if (!data) return null;

    return (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-[#0F1110]/60 backdrop-blur-md">
            <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                className="w-full max-w-2xl bg-white rounded-[40px] shadow-2xl overflow-hidden flex flex-col max-h-[80vh]"
            >
                <div className="p-8 border-b border-[#F4F5F3] flex items-center justify-between bg-white sticky top-0 z-10">
                    <div>
                        <h2 className="text-2xl font-black tracking-tight text-[#0F1110]">{data.title}</h2>
                        <p className="text-xs font-bold text-[#6B6F6D] uppercase tracking-widest mt-1">
                            {data.leads.length} contacts trouvés
                        </p>
                    </div>
                    <button onClick={onClose} className="p-3 hover:bg-[#F4F5F3] rounded-2xl text-[#6B6F6D] transition-colors">
                        <X className="w-6 h-6" />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-2 bg-[#F4F5F3]/30">
                    {data.leads.length > 0 ? (
                        data.leads.map((lead) => (
                            <button
                                key={lead.id}
                                onClick={() => {
                                    onSelectLead(lead);
                                    onClose();
                                }}
                                className="w-full group bg-white p-6 rounded-3xl border border-[#E6E8E4] hover:border-[#D9F06B] hover:shadow-xl hover:shadow-[#D9F06B]/5 transition-all text-left flex items-center justify-between gap-4"
                            >
                                <div className="min-w-0">
                                    <h4 className="font-black text-[#0F1110] text-lg leading-none mb-2 group-hover:text-[#D9F06B] transition-colors">
                                        {lead.name}
                                    </h4>
                                    <div className="flex items-center gap-3 text-xs font-bold text-[#6B6F6D]">
                                        <span>{lead.company || "Individuel"}</span>
                                        <span>•</span>
                                        <span>{lead.phone}</span>
                                    </div>
                                </div>
                                <div className="flex items-center gap-4">
                                    <div className="text-right hidden sm:block">
                                        <p className="text-[10px] font-black uppercase tracking-widest text-[#6B6F6D] leading-none mb-1">Dernière activité</p>
                                        <p className="text-xs font-bold text-[#0F1110]">
                                            {new Date(lead.updated_at).toLocaleDateString('fr-FR')}
                                        </p>
                                    </div>
                                    <div className="w-10 h-10 rounded-2xl bg-[#F4F5F3] group-hover:bg-[#D9F06B] flex items-center justify-center transition-colors">
                                        <ArrowUpRight className="w-5 h-5 text-[#0F1110]" />
                                    </div>
                                </div>
                            </button>
                        ))
                    ) : (
                        <div className="py-20 flex flex-col items-center justify-center text-[#6B6F6D]">
                            <p className="font-bold">Aucun contact dans cette catégorie</p>
                        </div>
                    )}
                </div>
            </motion.div>
        </div>
    );
}
