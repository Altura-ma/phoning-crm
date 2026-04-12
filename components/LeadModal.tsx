"use client";

import { useState, useMemo, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogOverlay,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Calendar as DatePicker } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Phone,
    Mail,
    Building2,
    Calendar as CalendarIcon,
    X,
    CheckCircle2,
    CheckCircle,
    AlertCircle,
    PhoneOff,
    PhoneMissed,
    MessageSquare,
    RotateCcw,
    PhoneCall,
    Trash2,
    Clock,
} from "lucide-react";
import DeleteConfirmDialog from "./DeleteConfirmDialog";
import TaskModal, { Task } from "./TaskModal";
import { useToast } from "@/hooks/use-toast";
import { Plus, Check } from "lucide-react";

interface Interaction {
    id: number;
    type: string;
    note: string | null;
    resultingStatus: string;
    created_at: string;
}

interface Lead {
    id: number;
    name: string;
    phone: string;
    email: string | null;
    company: string | null;
    notes: string | null;
    status: string;
    next_call_date: string | null;
    custom_fields?: Record<string, string> | null;
    interactions?: Interaction[];
    tasks?: Task[];
}

interface LeadModalProps {
    lead: Lead | null;
    onClose: () => void;
    onUpdate: () => void;
}

type WorkflowState = "idle" | "rappeler" | "call_passe";

export default function LeadModal({ lead, onClose, onUpdate }: LeadModalProps) {
    const [notes, setNotes] = useState("");
    const [loading, setLoading] = useState(false);
    const [workflowState, setWorkflowState] = useState<WorkflowState>("idle");
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
    const [selectedTime, setSelectedTime] = useState("10:00");
    const [callPasseNotes, setCallPasseNotes] = useState("");
    const [callPasseNextDate, setCallPasseNextDate] = useState<Date | undefined>(undefined);
    const [callPasseNextTime, setCallPasseNextTime] = useState("10:00");
    const [fullLead, setFullLead] = useState<Lead | null>(null);
    const [showTaskModal, setShowTaskModal] = useState(false);
    const [editingTask, setEditingTask] = useState<Task | null>(null);
    const [taskToDeleteId, setTaskToDeleteId] = useState<number | null>(null);
    const { toast } = useToast();

    const fetchFullLead = async (id: number) => {
        try {
            const res = await fetch(`/api/leads/${id}`);
            const data = await res.json();
            setFullLead(data);
        } catch (e) {
            console.error("Fetch full lead failed:", e);
        }
    };

    useEffect(() => {
        if (lead) {
            setNotes("");
            setWorkflowState("idle");
            setSelectedDate(undefined);
            setSelectedTime("10:00");
            setCallPasseNextDate(undefined);
            setCallPasseNextTime("10:00");
            setCallPasseNotes("");
            fetchFullLead(lead.id);
        } else {
            setFullLead(null);
        }
    }, [lead?.id]);

    if (!lead) return null;

    const combineDateTime = (date: Date, time: string) => {
        const [hours, minutes] = time.split(":").map(Number);
        const combined = new Date(date);
        combined.setHours(hours, minutes, 0, 0);
        return combined;
    };

    const updateLead = async (payload: Record<string, unknown>, isInstant = false) => {
        if (!lead) return false;

        if (isInstant) {
            onClose();
            onUpdate();
        } else {
            setLoading(true);
        }

        try {
            const res = await fetch(`/api/leads/${lead.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });
            if (!res.ok) throw new Error("Update failed");

            if (!isInstant) {
                onUpdate();
                fetchFullLead(lead.id); // Refresh history
                onClose(); 
            }
            return true;
        } catch (e) {
            console.error(e);
            toast({
                variant: "destructive",
                title: "Erreur",
                description: "Impossible de mettre à jour le prospect.",
            });
            return false;
        } finally {
            if (!isInstant) setLoading(false);
        }
    };

    const handleClosedAction = async (action: string) => {
        const payload: Record<string, unknown> = { action };
        const combinedNotes = notes.trim();
        if (combinedNotes) payload.notes = combinedNotes;
        await updateLead(payload, true);
    };

    const handlePostponeAction = async (action: string) => {
        const payload: Record<string, unknown> = { action };
        const combinedNotes = notes.trim();
        if (combinedNotes) payload.notes = combinedNotes;
        await updateLead(payload, true);
    };

    const handleRappelerConfirm = async () => {
        if (!selectedDate) return;
        const finalDate = combineDateTime(selectedDate, selectedTime);
        const payload: Record<string, unknown> = {
            action: "Rappeler",
            next_call_date: finalDate.toISOString(),
        };
        if (notes.trim()) payload.notes = notes.trim();
        const success = await updateLead(payload);

        if (success) {
            toast({
                title: "Rappel programmé",
                description: `Une tâche a été créée pour le ${format(finalDate, "d MMMM 'à' HH:mm", { locale: fr })}`,
            });
        }
    };

    const handleCallPasseConfirm = async () => {
        const payload: Record<string, unknown> = { action: "Call passé" };
        const combined = [notes.trim(), callPasseNotes.trim()].filter(Boolean).join("\n\n---\n");
        if (combined) payload.notes = combined;

        let finalDate = null;
        if (callPasseNextDate) {
            const date = combineDateTime(callPasseNextDate, callPasseNextTime);
            finalDate = date.toISOString();
            payload.next_call_date = finalDate;
        }

        await updateLead(payload);
    };

    const handleSaveNotes = async () => {
        if (!notes.trim()) return;
        await updateLead({ notes: notes.trim() });
    };

    const deleteTask = async (taskId: number) => {
        try {
            const res = await fetch(`/api/tasks/${taskId}`, {
                method: "DELETE"
            });
            if (res.ok) {
                if (lead) fetchFullLead(lead.id);
                onUpdate();
                toast({ title: "Tâche supprimée" });
            }
        } catch (e) {
            console.error("Delete task failed:", e);
        } finally {
            setTaskToDeleteId(null);
        }
    };

    const toggleTask = async (taskId: number, currentStatus: string) => {
        const newStatus = currentStatus === "Terminé" ? "À faire" : "Terminé";
        try {
            const res = await fetch(`/api/tasks/${taskId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ status: newStatus }),
            });
            if (res.ok) {
                if (lead) fetchFullLead(lead.id);
                onUpdate();
            }
        } catch (e) {
            console.error("Toggle task failed:", e);
        }
    };

    const confirmDelete = async () => {
        setShowDeleteConfirm(false);
        setLoading(true);
        try {
            const res = await fetch(`/api/leads/${lead.id}`, { method: "DELETE" });
            if (!res.ok) throw new Error("Delete failed");
            onUpdate();
            onClose();
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    const field = (label: string, value: string | null, icon: React.ReactNode) =>
        value ? (
            <div className="flex items-center gap-3 text-xs">
                <div className="w-8 h-8 rounded-lg bg-[#F4F5F3] flex items-center justify-center text-[#0F1110]">
                    {icon}
                </div>
                <div className="flex flex-col">
                    <span className="text-[10px] font-black uppercase tracking-widest text-[#6B6F6D] leading-none mb-0.5">{label}</span>
                    <span className="font-bold text-[#0F1110] break-all">{value}</span>
                </div>
            </div>
        ) : null;

    return (
        <Dialog open={!!lead} onOpenChange={open => !open && onClose()}>
            <DialogOverlay className="bg-[#0F1110]/20 backdrop-blur-md" />
            <DialogContent className="fixed inset-y-4 left-1/2 -translate-x-1/2 translate-y-0 max-w-7xl w-[98vw] z-50 overflow-hidden bg-white border-[#E6E8E4] shadow-2xl p-0 rounded-[40px] flex flex-col outline-none">
                <motion.div
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                    className="flex flex-col h-full min-h-0"
                >
                    {/* Header Section */}
                    <div className="px-10 py-5 border-b border-[#F4F5F3] bg-white z-10">
                        <div className="flex items-center justify-between gap-8">
                            <div className="flex items-center gap-6 min-w-0">
                                <DialogTitle className="text-xl md:text-2xl font-black text-[#0F1110] tracking-tight truncate shrink-0">
                                    {lead.name}
                                </DialogTitle>
                                <div className="flex items-center gap-2 overflow-hidden">
                                    {lead.company && (
                                        <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F4F5F3] text-[9px] font-black uppercase tracking-widest text-[#6B6F6D] whitespace-nowrap">
                                            <Building2 className="w-3 h-3" />
                                            {lead.company}
                                        </div>
                                    )}
                                    <Badge className="bg-[#D9F06B] text-[#0F1110] hover:bg-[#D9F06B] border-none text-[9px] font-black uppercase tracking-widest px-3 py-1 rounded-full shrink-0">
                                        {lead.status}
                                    </Badge>
                                </div>
                            </div>
                            <Button
                                variant="ghost"
                                size="icon"
                                onClick={onClose}
                                className="h-12 w-12 rounded-full hover:bg-[#F4F5F3] text-[#0F1110] transition-all border border-[#E6E8E4] shrink-0"
                            >
                                <X className="w-5 h-5" />
                            </Button>
                        </div>
                    </div>

                    <div className="flex-1 flex flex-col sm:flex-row overflow-hidden min-h-0">
                        {/* LEFT COLUMN: Info & History */}
                        <div className="flex-1 overflow-y-auto p-8 space-y-6 border-r border-[#F4F5F3] min-h-0">
                            {/* Essential Info Grid */}
                            <div className="grid grid-cols-2 gap-4 bg-[#F4F5F3]/40 p-6 rounded-[32px] border border-[#E6E8E4]">
                                {field("Téléphone", lead.phone, <Phone className="w-4 h-4" />)}
                                {field("Email", lead.email, <Mail className="w-4 h-4" />)}
                                {lead.next_call_date &&
                                    field(
                                        "Prochain rappel",
                                        format(new Date(lead.next_call_date), "dd MMM yyyy", { locale: fr }),
                                        <CalendarIcon className="w-4 h-4" />
                                    )}

                                {/* Custom Fields - Inline */}
                                {lead.custom_fields && Object.entries(lead.custom_fields).length > 0 && (
                                    <div className="col-span-2 pt-4 mt-1 border-t border-[#E6E8E4] grid grid-cols-2 gap-4">
                                        {Object.entries(lead.custom_fields).map(([key, value]) => (
                                            <div key={key} className="flex flex-col gap-0.5">
                                                <span className="text-[9px] font-black uppercase tracking-widest text-[#6B6F6D]/50 leading-none mb-1">{key}</span>
                                                <span className="text-xs font-bold text-[#0F1110]">{value}</span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div className="space-y-4">
                                <Label className="text-[10px] font-black uppercase tracking-widest text-[#6B6F6D] pl-2">Historique des échanges</Label>
                                <div className="space-y-4 pr-2">
                                    <AnimatePresence mode="popLayout">
                                        {fullLead?.interactions && fullLead.interactions.length > 0 ? (
                                            fullLead.interactions.map((interaction, idx) => (
                                                <motion.div
                                                    key={interaction.id}
                                                    initial={{ opacity: 0, x: -10 }}
                                                    animate={{ opacity: 1, x: 0 }}
                                                    className="relative pl-6 pb-6 border-l border-[#F4F5F3] last:pb-0"
                                                >
                                                    {/* Timeline Dot */}
                                                    <div className="absolute left-[-5px] top-1 w-2.5 h-2.5 rounded-full bg-[#D9F06B] border-4 border-white shadow-sm" />

                                                    <div className="space-y-1.5">
                                                        <div className="flex items-center justify-between">
                                                            <div className="flex items-center gap-2">
                                                                <span className="text-[10px] font-black uppercase tracking-widest text-[#0F1110]">
                                                                    {format(new Date(interaction.created_at), "dd MMMM yyyy - HH:mm", { locale: fr })}
                                                                </span>
                                                                <span className="text-[8px] font-black text-[#6B6F6D]/40">|</span>
                                                                <Badge className="bg-[#F4F5F3] text-[#0F1110] border-none text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full">
                                                                    {interaction.type}
                                                                </Badge>
                                                            </div>
                                                        </div>

                                                        {interaction.note && (
                                                            <p className="text-sm font-medium text-[#6B6F6D] leading-relaxed bg-[#F4F5F3]/30 p-3 rounded-2xl">
                                                                {interaction.note}
                                                            </p>
                                                        )}

                                                        <div className="flex items-center gap-1.5 text-[9px] font-bold text-[#6B6F6D]/50">
                                                            <span>Statut :</span>
                                                            <span className="text-[#0F1110]">{interaction.resultingStatus}</span>
                                                        </div>
                                                    </div>
                                                </motion.div>
                                            ))
                                        ) : (
                                            <div className="flex flex-col items-center justify-center py-10 text-[#6B6F6D]/40 italic bg-[#F4F5F3]/20 rounded-[32px] border border-dashed border-[#E6E8E4]">
                                                Aucune interaction enregistrée
                                            </div>
                                        )}
                                    </AnimatePresence>
                                </div>
                            </div>

                            {/* Tâches Liées Section (Block) */}
                            <div className="bg-[#F4F5F3]/30 rounded-[32px] p-6 border border-[#E6E8E4] space-y-4">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <div className="w-1.5 h-6 bg-[#D9F06B] rounded-full" />
                                        <Label className="text-[11px] font-black uppercase tracking-widest text-[#0F1110]">Tâches liées</Label>
                                    </div>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        onClick={() => {
                                            setEditingTask(null);
                                            setShowTaskModal(true);
                                        }}
                                        className="h-8 w-8 rounded-xl bg-[#D9F06B] hover:bg-[#c9e15a] text-[#0F1110] transition-all shadow-sm"
                                    >
                                        <Plus className="w-4 h-4" />
                                    </Button>
                                </div>
                                <div className="space-y-2.5">
                                    {fullLead?.tasks && fullLead.tasks.length > 0 ? (
                                        fullLead.tasks.map((task) => (
                                            <div
                                                key={task.id}
                                                className="group flex items-center justify-between p-4 bg-white rounded-2xl border border-[#E6E8E4] hover:border-[#D9F06B] transition-all shadow-sm hover:shadow-md"
                                            >
                                                <div className="flex items-center gap-3">
                                                    <button
                                                        onClick={() => toggleTask(task.id, task.status)}
                                                        className={`w-5 h-5 rounded-lg border-2 transition-all flex items-center justify-center ${
                                                            task.status === "Terminé" 
                                                            ? "bg-[#D9F06B] border-[#D9F06B] text-[#0F1110]" 
                                                            : "border-[#E6E8E4] bg-[#F4F5F3]/50 hover:border-[#D9F06B]"
                                                        }`}
                                                    >
                                                        {task.status === "Terminé" && <Check className="w-3 h-3" strokeWidth={4} />}
                                                    </button>
                                                    <div className="flex flex-col">
                                                        <span className={`text-xs font-black tracking-tight ${task.status === "Terminé" ? "line-through text-[#6B6F6D]/50" : "text-[#0F1110]"}`}>
                                                            {task.title}
                                                        </span>
                                                        <div className="flex items-center gap-1.5 mt-0.5">
                                                            <CalendarIcon className="w-2.5 h-2.5 text-[#6B6F6D]/40" />
                                                            <span className="text-[9px] font-bold text-[#6B6F6D]/60 uppercase tracking-tighter">
                                                                {format(new Date(task.deadline), "dd MMMM", { locale: fr })} • {task.type}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={() => {
                                                            setEditingTask(task);
                                                            setShowTaskModal(true);
                                                        }}
                                                        className="h-9 px-3 text-[10px] font-black uppercase tracking-widest text-[#6B6F6D] hover:text-[#0F1110] hover:bg-[#F4F5F3] rounded-xl border border-[#F4F5F3]"
                                                    >
                                                        ÉDITER
                                                    </Button>
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={() => setTaskToDeleteId(task.id)}
                                                        className="h-9 w-9 p-0 text-[#6B6F6D]/40 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all border border-transparent hover:border-red-100"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </Button>
                                                </div>
                                            </div>
                                        ))
                                    ) : (
                                        <div className="flex flex-col items-center justify-center py-8 text-[#6B6F6D]/30 bg-white/50 rounded-2xl border border-dashed border-[#E6E8E4]">
                                            <div className="w-8 h-8 rounded-full bg-[#F4F5F3] flex items-center justify-center mb-2">
                                                <Clock className="w-4 h-4" />
                                            </div>
                                            <p className="text-[10px] font-bold uppercase tracking-widest">Aucune tâche</p>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Dangerous Zone Move here to save space */}
                            <div className="pt-4 flex justify-start">
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    className="text-[8px] font-black uppercase tracking-[0.3em] text-red-500/30 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all h-8 px-4"
                                    onClick={() => setShowDeleteConfirm(true)}
                                    disabled={loading}
                                >
                                    <Trash2 className="w-3 h-3 mr-2" />
                                    Supprimer définitivement
                                </Button>
                            </div>
                            {/* Bottom Spacer to avoid rounded corner cut */}
                            <div className="h-10 shrink-0" />
                        </div>

                        {/* RIGHT COLUMN: Action Zone */}
                        <div className="w-full sm:w-[400px] p-4 lg:p-6 flex flex-col bg-[#F4F5F3]/10 h-full overflow-hidden min-h-0">
                            <div className="bg-[#0F1110] rounded-[40px] p-6 lg:p-8 space-y-4 shadow-2xl relative overflow-y-auto flex flex-col h-full min-h-0">
                                <div className="absolute top-0 right-0 w-32 h-32 bg-[#D9F06B]/5 rounded-full -mr-16 -mt-16 blur-2xl" />

                                <div className="space-y-3 relative z-10">
                                    <div className="flex items-center justify-between px-1">
                                        <Label className="text-[10px] font-black uppercase tracking-widest text-white/40">Compte-rendu</Label>
                                        <div className="flex items-center gap-2">
                                            <div className="w-1.5 h-1.5 rounded-full bg-[#D9F06B] animate-pulse" />
                                            <span className="text-[10px] text-[#D9F06B] font-black uppercase tracking-tighter">Live</span>
                                        </div>
                                    </div>
                                    <Textarea
                                        value={notes}
                                        onChange={e => setNotes(e.target.value)}
                                        placeholder="Notez les points clés..."
                                        className="resize-none bg-white/5 border-white/10 text-white text-base rounded-[28px] placeholder:text-white/20 focus-visible:ring-[#D9F06B] h-20 lg:h-24 p-6"
                                    />
                                </div>

                                {/* === WORKFLOW BUTTONS === */}
                                <div className="relative z-10 h-fit">
                                    <AnimatePresence mode="wait">
                                        {workflowState === "idle" && (
                                            <motion.div
                                                initial={{ opacity: 0, y: 10 }}
                                                animate={{ opacity: 1, y: 0 }}
                                                exit={{ opacity: 0, y: -10 }}
                                                className="space-y-4"
                                            >
                                                <div className="grid grid-cols-1 gap-2.5">
                                                    <Button
                                                        className="bg-[#D9F06B] text-[#0F1110] hover:bg-[#c9e15a] rounded-2xl h-12 font-black transition-all shadow-xl shadow-[#D9F06B]/10 gap-3 text-xs"
                                                        onClick={() => handleClosedAction("RDV obtenu")}
                                                        disabled={loading}
                                                    >
                                                        <CheckCircle2 className="w-4 h-4" />
                                                        MARQUER RDV OBTENU
                                                    </Button>
                                                    <Button
                                                        variant="outline"
                                                        className="bg-white/5 border-white/10 text-white hover:bg-white/10 rounded-2xl h-12 font-black transition-all gap-3 text-xs"
                                                        onClick={() => setWorkflowState("call_passe")}
                                                        disabled={loading}
                                                    >
                                                        <PhoneCall className="w-4 h-4 text-[#D9F06B]" />
                                                        APPEL RÉALISÉ
                                                    </Button>
                                                </div>

                                                <div className="grid grid-cols-3 gap-2">
                                                    <Button
                                                        variant="ghost"
                                                        className="text-[9px] font-black text-white/50 hover:text-white hover:bg-white/5 rounded-xl h-10 uppercase tracking-widest border border-white/5"
                                                        onClick={() => handlePostponeAction("NRP")}
                                                    >
                                                        NRP
                                                    </Button>
                                                    <Button
                                                        variant="ghost"
                                                        className="text-[9px] font-black text-[#D9F06B]/60 hover:text-[#D9F06B] hover:bg-[#D9F06B]/5 rounded-xl h-10 uppercase tracking-widest border border-[#D9F06B]/10"
                                                        onClick={() => setWorkflowState("rappeler")}
                                                    >
                                                        RAPPEL
                                                    </Button>
                                                    <Button
                                                        variant="ghost"
                                                        className="text-[9px] font-black text-white/50 hover:text-white hover:bg-white/5 rounded-xl h-10 uppercase tracking-widest border border-white/5"
                                                        onClick={() => handleClosedAction("Pas intéressé")}
                                                    >
                                                        KO
                                                    </Button>
                                                </div>

                                                {notes.trim() && (
                                                    <Button
                                                        variant="ghost"
                                                        className="w-full text-[9px] font-bold text-white/20 hover:text-[#D9F06B] transition-colors h-8"
                                                        onClick={handleSaveNotes}
                                                        disabled={loading}
                                                    >
                                                        SAUVEGARDER LA NOTE
                                                    </Button>
                                                )}
                                            </motion.div>
                                        )}

                                        {workflowState === "rappeler" && (
                                            <motion.div
                                                initial={{ opacity: 0, x: 20 }}
                                                animate={{ opacity: 1, x: 0 }}
                                                exit={{ opacity: 0, x: -20 }}
                                                className="space-y-4"
                                            >
                                                <div className="p-5 rounded-[32px] bg-white/5 border border-white/10 space-y-5">
                                                    <p className="text-[9px] font-black text-[#D9F06B] uppercase tracking-[0.2em] text-center">PLANIFIER LE RAPPEL</p>
                                                    <div className="flex gap-2 items-center">
                                                        <div className="flex-[2] min-w-0">
                                                            <Popover>
                                                                <PopoverTrigger>
                                                                    <button type="button" className="w-full bg-white text-[#0F1110] hover:bg-[#F4F5F3] rounded-[20px] h-12 font-black gap-2.5 flex items-center justify-center border-none shadow-lg text-xs">
                                                                        <CalendarIcon className="w-4 h-4 text-[#6B6F6D] shrink-0" />
                                                                        <span className="truncate">
                                                                            {selectedDate
                                                                                ? format(selectedDate, "dd MMM yyyy", { locale: fr })
                                                                                : "Choisir un jour"}
                                                                        </span>
                                                                    </button>
                                                                </PopoverTrigger>
                                                                <PopoverContent className="p-0 border-none rounded-3xl shadow-2xl bg-white" align="center">
                                                                    <DatePicker
                                                                        mode="single"
                                                                        selected={selectedDate}
                                                                        onSelect={setSelectedDate}
                                                                        disabled={date => date < new Date(new Date().setHours(0, 0, 0, 0))}
                                                                        className="rounded-3xl"
                                                                    />
                                                                </PopoverContent>
                                                            </Popover>
                                                        </div>

                                                        <div className="flex-1 relative">
                                                            <Clock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6B6F6D]" />
                                                            <input
                                                                type="time"
                                                                value={selectedTime}
                                                                onChange={(e) => setSelectedTime(e.target.value)}
                                                                className="w-full bg-white text-[#0F1110] rounded-[20px] h-12 font-black pl-9 pr-3 border-none shadow-lg text-xs focus:ring-2 focus:ring-[#D9F06B] outline-none appearance-none"
                                                            />
                                                        </div>
                                                    </div>
                                                    <div className="flex gap-2">
                                                        <Button
                                                            variant="ghost"
                                                            className="flex-1 text-white/40 font-black text-[9px] uppercase tracking-widest hover:text-white h-12"
                                                            onClick={() => setWorkflowState("idle")}
                                                        >
                                                            RETOUR
                                                        </Button>
                                                        <Button
                                                            className="flex-[2] bg-[#D9F06B] text-[#0F1110] hover:bg-[#c9e15a] rounded-2xl h-12 font-black text-xs"
                                                            onClick={handleRappelerConfirm}
                                                            disabled={!selectedDate || loading}
                                                        >
                                                            CONFIRMER
                                                        </Button>
                                                    </div>
                                                </div>
                                            </motion.div>
                                        )}

                                        {workflowState === "call_passe" && (
                                            <motion.div
                                                initial={{ opacity: 0, x: 20 }}
                                                animate={{ opacity: 1, x: 0 }}
                                                exit={{ opacity: 0, x: -20 }}
                                                className="space-y-4"
                                            >
                                                <div className="p-5 rounded-[32px] bg-white/5 border border-white/10 space-y-5">
                                                    <p className="text-[9px] font-black text-[#D9F06B] uppercase tracking-[0.2em] text-center">CALL PASSÉ — SUITE</p>
                                                    <div className="space-y-2.5">
                                                        <Label className="text-[9px] text-white/30 uppercase font-black tracking-widest pl-1">Prochain appel (Optionnel)</Label>
                                                        <div className="flex gap-2 items-center">
                                                            <div className="flex-[2] min-w-0">
                                                                <Popover>
                                                                    <PopoverTrigger>
                                                                        <button type="button" className="w-full bg-white text-[#0F1110] hover:bg-[#F4F5F3] rounded-[20px] h-12 font-black gap-2.5 flex items-center justify-center border-none shadow-lg text-xs">
                                                                            <CalendarIcon className="w-4 h-4 text-[#6B6F6D] shrink-0" />
                                                                            <span className="truncate">
                                                                                {callPasseNextDate
                                                                                    ? format(callPasseNextDate, "dd MMM yyyy", { locale: fr })
                                                                                    : "Non planifié"}
                                                                            </span>
                                                                        </button>
                                                                    </PopoverTrigger>
                                                                    <PopoverContent className="p-0 border-none rounded-3xl bg-white shadow-2xl" align="center">
                                                                        <DatePicker
                                                                            mode="single"
                                                                            selected={callPasseNextDate}
                                                                            onSelect={setCallPasseNextDate}
                                                                            disabled={date => date < new Date(new Date().setHours(0, 0, 0, 0))}
                                                                            className="rounded-3xl"
                                                                        />
                                                                    </PopoverContent>
                                                                </Popover>
                                                            </div>

                                                            {callPasseNextDate && (
                                                                <div className="flex-1 relative">
                                                                    <Clock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6B6F6D]" />
                                                                    <input
                                                                        type="time"
                                                                        value={callPasseNextTime}
                                                                        onChange={(e) => setCallPasseNextTime(e.target.value)}
                                                                        className="w-full bg-white text-[#0F1110] rounded-[20px] h-12 font-black pl-9 pr-3 border-none shadow-lg text-xs focus:ring-2 focus:ring-[#D9F06B] outline-none appearance-none"
                                                                    />
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>
                                                    <div className="flex gap-2 pt-4 border-t border-white/5">
                                                        <Button variant="ghost" className="flex-1 text-white/40 font-black text-[9px] uppercase tracking-widest h-12" onClick={() => setWorkflowState("idle")}>
                                                            ANNULER
                                                        </Button>
                                                        <Button
                                                            className="flex-[2] bg-[#D9F06B] text-[#0F1110] hover:bg-[#c9e15a] rounded-2xl h-12 font-black shadow-lg shadow-[#D9F06B]/10 text-xs"
                                                            onClick={handleCallPasseConfirm}
                                                            disabled={loading}
                                                        >
                                                            ENREGISTRER
                                                        </Button>
                                                    </div>
                                                </div>
                                            </motion.div>
                                        )}
                                    </AnimatePresence>
                                </div>
                            </div>
                        </div>
                    </div>
                </motion.div>
            </DialogContent>

            <DeleteConfirmDialog
                open={showDeleteConfirm}
                onOpenChange={setShowDeleteConfirm}
                onConfirm={confirmDelete}
            />

            <DeleteConfirmDialog
                open={!!taskToDeleteId}
                onOpenChange={(open) => !open && setTaskToDeleteId(null)}
                onConfirm={() => taskToDeleteId && deleteTask(taskToDeleteId)}
                title="Supprimer la tâche"
                description="Voulez-vous vraiment supprimer cette tâche ? Cette action est irréversible."
            />

            <TaskModal
                isOpen={showTaskModal}
                task={editingTask}
                initialLeadId={lead.id}
                initialLeadName={lead.name}
                onClose={() => {
                    setShowTaskModal(false);
                    setEditingTask(null);
                }}
                onTaskSaved={() => {
                    setShowTaskModal(false);
                    setEditingTask(null);
                    fetchFullLead(lead.id);
                    onUpdate();
                }}
            />
        </Dialog>
    );
}
