"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { format } from "date-fns";
import { X, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

export interface Task {
    id: number;
    title: string;
    type: string;
    priority: string;
    status: string;
    deadline: string;
    lead_id: number | null;
    lead?: {
        id: number;
        name: string;
        company: string | null;
    };
}

interface TaskModalProps {
    isOpen: boolean;
    task?: Task | null;
    onClose: () => void;
    onTaskSaved: () => void;
    initialLeadId?: number | null;
    initialLeadName?: string | null;
}

export default function TaskModal({ 
    isOpen, 
    task, 
    onClose, 
    onTaskSaved,
    initialLeadId,
    initialLeadName
}: TaskModalProps) {
    const [title, setTitle] = useState("");
    const [type, setType] = useState("Appel");
    const [priority, setPriority] = useState("Moyenne");
    const [status, setStatus] = useState("À faire");
    const [deadline, setDeadline] = useState(format(new Date(), "yyyy-MM-dd'T'10:00"));
    const [leadId, setLeadId] = useState<number | null>(null);
    const [leadSearch, setLeadSearch] = useState("");
    const [leads, setLeads] = useState<any[]>([]);
    const [showLeadResults, setShowLeadResults] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const { toast } = useToast();

    useEffect(() => {
        if (task) {
            setTitle(task.title);
            setType(task.type);
            setPriority(task.priority);
            setStatus(task.status);
            setDeadline(format(new Date(task.deadline), "yyyy-MM-dd'T'HH:mm"));
            setLeadId(task.lead_id);
            setLeadSearch(task.lead?.name || "");
        } else {
            setTitle("");
            setType("Appel");
            setPriority("Moyenne");
            setStatus("À faire");
            setDeadline(format(new Date(), "yyyy-MM-dd'T'10:00"));
            setLeadId(initialLeadId || null);
            setLeadSearch(initialLeadName || "");
        }
    }, [task, isOpen, initialLeadId, initialLeadName]);

    useEffect(() => {
        const fetchLeads = async () => {
            try {
                const res = await fetch("/api/leads?all=true&contacts=true");
                const data = await res.json();
                if (Array.isArray(data)) setLeads(data);
            } catch (e) {
                console.error("Fetch leads for task modal failed:", e);
            }
        };
        if (isOpen && !initialLeadId) fetchLeads();
    }, [isOpen, initialLeadId]);

    if (!isOpen) return null;

    const filteredLeads = leads.filter(l => 
        l.name.toLowerCase().includes(leadSearch.toLowerCase()) ||
        (l.company || "").toLowerCase().includes(leadSearch.toLowerCase())
    ).slice(0, 5);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            const url = task ? `/api/tasks/${task.id}` : "/api/tasks";
            const method = task ? "PATCH" : "POST";
            
            const res = await fetch(url, {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ title, type, priority, status, deadline, lead_id: leadId }),
            });

            if (res.ok) {
                toast({
                    title: task ? "Tâche modifiée" : "Tâche créée",
                    description: `La tâche a été ${task ? "mise à jour" : "ajoutée"} avec succès.`,
                });
                onTaskSaved();
            } else {
                const data = await res.json();
                toast({
                    variant: "destructive",
                    title: "Erreur",
                    description: data.error || "Une erreur est survenue.",
                });
            }
        } catch (e) {
            toast({
                variant: "destructive",
                title: "Erreur réseau",
                description: "Impossible de contacter l'API.",
            });
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-[#0F1110]/40 backdrop-blur-sm">
            <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                className="w-full max-w-md bg-white rounded-[40px] p-8 shadow-2xl border border-[#E6E8E4] relative"
            >
                <div className="flex items-center justify-between mb-8">
                    <h2 className="text-2xl font-black tracking-tight text-[#0F1110]">
                        {task ? "Modifier la tâche" : "Nouvelle tâche"}
                    </h2>
                    <button onClick={onClose} className="p-2 hover:bg-[#F4F5F3] rounded-full text-[#6B6F6D] transition-colors">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="space-y-2">
                        <label className="text-[10px] font-black uppercase tracking-widest text-[#6B6F6D] ml-1">Titre de la tâche</label>
                        <Input
                            required
                            placeholder="Ex: Rappeler l'associé de ABC Corp"
                            value={title}
                            onChange={e => setTitle(e.target.value)}
                            className="h-12 rounded-2xl border-[#E6E8E4] focus-visible:ring-[#D9F06B] font-bold"
                        />
                    </div>

                    {!initialLeadId && (
                        <div className="space-y-2 relative">
                            <label className="text-[10px] font-black uppercase tracking-widest text-[#6B6F6D] ml-1">Prospect lié (optionnel)</label>
                            <div className="relative">
                                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6B6F6D]" />
                                <Input
                                    placeholder="Rechercher un prospect..."
                                    value={leadSearch}
                                    onChange={e => {
                                        setLeadSearch(e.target.value);
                                        setShowLeadResults(true);
                                        if (!e.target.value) setLeadId(null);
                                    }}
                                    onFocus={() => setShowLeadResults(true)}
                                    className="h-12 pl-11 rounded-2xl border-[#E6E8E4] focus-visible:ring-[#D9F06B] font-bold"
                                />
                            </div>
                            
                            <AnimatePresence>
                                {showLeadResults && leadSearch && (
                                    <motion.div 
                                        initial={{ opacity: 0, y: -10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, y: -10 }}
                                        className="absolute z-10 w-full mt-2 bg-white rounded-2xl border border-[#E6E8E4] shadow-xl overflow-hidden"
                                    >
                                        {filteredLeads.length > 0 ? (
                                            filteredLeads.map(l => (
                                                <button
                                                    key={l.id}
                                                    type="button"
                                                    onClick={() => {
                                                        setLeadId(l.id);
                                                        setLeadSearch(l.name);
                                                        setShowLeadResults(false);
                                                    }}
                                                    className="w-full px-4 py-3 text-left hover:bg-[#F4F5F3] transition-colors border-b border-[#F4F5F3] last:border-none"
                                                >
                                                    <p className="text-sm font-black text-[#0F1110]">{l.name}</p>
                                                    <p className="text-[10px] text-[#6B6F6D] font-bold">{l.company || "Pas d'entreprise"}</p>
                                                </button>
                                            ))
                                        ) : (
                                            <div className="px-4 py-3 text-sm text-[#6B6F6D] font-bold">Aucun résultat</div>
                                        )}
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>
                    )}

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase tracking-widest text-[#6B6F6D] ml-1">Type</label>
                            <select
                                value={type}
                                onChange={e => setType(e.target.value)}
                                className="w-full h-12 rounded-2xl border-[#E6E8E4] bg-white px-4 text-sm font-bold focus:ring-2 focus:ring-[#D9F06B] outline-none"
                            >
                                <option>Appel</option>
                                <option>Email</option>
                                <option>Administratif</option>
                                <option>Autre</option>
                            </select>
                        </div>
                        <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase tracking-widest text-[#6B6F6D] ml-1">Priorité</label>
                            <select
                                value={priority}
                                onChange={e => setPriority(e.target.value)}
                                className="w-full h-12 rounded-2xl border-[#E6E8E4] bg-white px-4 text-sm font-bold focus:ring-2 focus:ring-[#D9F06B] outline-none"
                            >
                                <option>Basse</option>
                                <option>Moyenne</option>
                                <option>Haute</option>
                            </select>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase tracking-widest text-[#6B6F6D] ml-1">Statut</label>
                            <select
                                value={status}
                                onChange={e => setStatus(e.target.value)}
                                className="w-full h-12 rounded-2xl border-[#E6E8E4] bg-white px-4 text-sm font-bold focus:ring-2 focus:ring-[#D9F06B] outline-none"
                            >
                                <option>À faire</option>
                                <option>En cours</option>
                                <option>Terminé</option>
                            </select>
                        </div>
                        <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase tracking-widest text-[#6B6F6D] ml-1">Échéance</label>
                            <Input
                                type="datetime-local"
                                required
                                value={deadline}
                                onChange={e => setDeadline(e.target.value)}
                                className="h-12 rounded-2xl border-[#E6E8E4] focus-visible:ring-[#D9F06B] font-bold text-xs"
                            />
                        </div>
                    </div>

                    <Button
                        disabled={submitting}
                        type="submit"
                        className="w-full h-14 bg-[#0F1110] hover:bg-[#232624] text-white rounded-2xl font-black transition-all shadow-xl shadow-[#0F1110]/10 border-none mt-4"
                    >
                        {submitting ? "ENREGISTREMENT..." : (task ? "MODIFIER LA TÂCHE" : "CRÉER LA TÂCHE")}
                    </Button>
                </form>
            </motion.div>
        </div>
    );
}
