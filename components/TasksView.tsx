"use client";

import { useState, useEffect, useCallback } from "react";
import {
    CheckCircle2,
    Circle,
    Clock,
    AlertCircle,
    Plus,
    Search,
    Filter,
    Phone,
    Mail,
    FileText,
    MoreHorizontal,
    Trash2,
    ArrowUpRight,
    X
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { motion, AnimatePresence } from "framer-motion";
import TaskModal, { Task } from "./TaskModal";
import DeleteConfirmDialog from "./DeleteConfirmDialog";
import { useToast } from "@/hooks/use-toast";

interface TasksViewProps {
    onSelectLead: (lead: any) => void;
    onRefresh: () => void;
}

export default function TasksView({ onSelectLead, onRefresh }: TasksViewProps) {
    const [tasks, setTasks] = useState<Task[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [filterStatus, setFilterStatus] = useState("all");
    const [showAddModal, setShowAddModal] = useState(false);
    const [editingTask, setEditingTask] = useState<Task | null>(null);
    const [taskToDeleteId, setTaskToDeleteId] = useState<number | null>(null);
    const { toast } = useToast();

    const fetchTasks = useCallback(async () => {
        setLoading(true);
        try {
            const res = await fetch("/api/tasks");
            const data = await res.json();
            if (Array.isArray(data)) {
                setTasks(data);
            } else {
                console.error("Fetch tasks: not an array", data);
            }
        } catch (e) {
            console.error("Fetch tasks failed:", e);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchTasks();
    }, [fetchTasks]);

    const toggleStatus = async (task: Task) => {
        const newStatus = task.status === "Terminé" ? "À faire" : "Terminé";
        try {
            const res = await fetch(`/api/tasks/${task.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ status: newStatus }),
            });
            if (res.ok) {
                fetchTasks();
                onRefresh();
            } else {
                throw new Error("Failed to toggle status");
            }
        } catch (e) {
            console.error("Update task failed:", e);
            toast({
                variant: "destructive",
                title: "Erreur",
                description: "Impossible de mettre à jour la tâche.",
            });
        }
    };

    const deleteTask = async (id: number) => {
        try {
            const res = await fetch(`/api/tasks/${id}`, { method: "DELETE" });
            if (res.ok) {
                fetchTasks();
                toast({ title: "Tâche supprimée" });
            }
        } catch (e) {
            console.error("Delete task failed:", e);
        } finally {
            setTaskToDeleteId(null);
        }
    };

    const filteredTasks = tasks.filter(t => {
        const matchesSearch = t.title.toLowerCase().includes(search.toLowerCase()) ||
            (t.lead?.name || "").toLowerCase().includes(search.toLowerCase());
        const matchesStatus = filterStatus === "all" || t.status === filterStatus;
        return matchesSearch && matchesStatus;
    });

    const getTypeIcon = (type: string) => {
        switch (type) {
            case "Appel": return <Phone className="w-4 h-4" />;
            case "Email": return <Mail className="w-4 h-4" />;
            case "Administratif": return <FileText className="w-4 h-4" />;
            default: return <Clock className="w-4 h-4" />;
        }
    };

    const getPriorityColor = (priority: string) => {
        switch (priority) {
            case "Haute": return "text-red-500 bg-red-50";
            case "Moyenne": return "text-orange-500 bg-orange-50";
            case "Basse": return "text-blue-500 bg-blue-50";
            default: return "text-gray-500 bg-gray-50";
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="relative flex-1 max-w-md">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6B6F6D]" />
                    <Input
                        placeholder="Rechercher une tâche ou un prospect..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="pl-10 h-10 rounded-xl border-[#E6E8E4] bg-white focus-visible:ring-[#D9F06B]"
                    />
                </div>
                <div className="flex items-center gap-3">
                    <div className="flex bg-[#F4F5F3] p-1 rounded-xl border border-[#E6E8E4]">
                        {["all", "À faire", "En cours", "Terminé"].map((s) => (
                            <button
                                key={s}
                                onClick={() => setFilterStatus(s)}
                                className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all ${filterStatus === s ? "bg-white text-[#0F1110] shadow-sm" : "text-[#6B6F6D] hover:text-[#0F1110]"}`}
                            >
                                {s === "all" ? "Tous" : s}
                            </button>
                        ))}
                    </div>
                    <Button
                        onClick={() => setShowAddModal(true)}
                        className="bg-[#D9F06B] hover:bg-[#c4db5a] text-[#0F1110] h-10 px-6 rounded-xl font-black text-xs shadow-lg shadow-[#D9F06B]/20 border-none"
                    >
                        <Plus className="w-4 h-4 mr-2" />
                        NOUVELLE TÂCHE
                    </Button>
                </div>
            </div>

            {loading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {[...Array(6)].map((_, i) => (
                        <div key={i} className="h-40 rounded-3xl bg-white border border-[#E6E8E4] animate-pulse" />
                    ))}
                </div>
            ) : filteredTasks.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-[#6B6F6D] bg-white rounded-[40px] border border-[#E6E8E4] border-dashed">
                    <ClipboardListIcon className="w-12 h-12 mb-4 opacity-20" />
                    <p className="font-bold">Aucune tâche trouvée</p>
                    <p className="text-sm">Commencez par planifier un rappel ou créez une tâche manuelle.</p>
                    <Button
                        variant="ghost"
                        onClick={() => setShowAddModal(true)}
                        className="mt-4 text-[#0F1110] font-black underline underline-offset-4 hover:bg-transparent"
                    >
                        Créer ma première tâche
                    </Button>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pb-20">
                    <AnimatePresence>
                        {filteredTasks.map((task) => (
                            <motion.div
                                key={task.id}
                                layout
                                initial={{ opacity: 0, scale: 0.95 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.95 }}
                                className={`group p-6 rounded-[32px] border transition-all hover:shadow-xl hover:shadow-[#0F1110]/5 ${task.status === "Terminé" ? "bg-[#F4F5F3]/50 border-[#E6E8E4]" : "bg-white border-[#E6E8E4] shadow-sm"}`}
                            >
                                <div className="flex items-start justify-between mb-4">
                                    <button
                                        onClick={() => toggleStatus(task)}
                                        className={`mt-1 transition-colors ${task.status === "Terminé" ? "text-[#D9F06B]" : "text-[#6B6F6D]/20 hover:text-[#D9F06B]"}`}
                                    >
                                        {task.status === "Terminé" ? <CheckCircle2 className="w-6 h-6 fill-current" /> : <Circle className="w-6 h-6" />}
                                    </button>
                                    <div className="flex gap-2">
                                        <Badge variant="outline" className={`text-[9px] font-black uppercase tracking-widest border-none px-2.5 py-1 rounded-full ${getPriorityColor(task.priority)}`}>
                                            {task.priority}
                                        </Badge>
                                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                            <button
                                                onClick={() => setEditingTask(task)}
                                                className="p-1.5 text-[#6B6F6D]/30 hover:text-[#0F1110] transition-colors"
                                                title="Modifier"
                                            >
                                                <MoreHorizontal className="w-4 h-4" />
                                            </button>
                                            <button
                                                onClick={() => setTaskToDeleteId(task.id)}
                                                className="p-1.5 text-[#6B6F6D]/30 hover:text-red-500 transition-colors"
                                                title="Supprimer"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                <div className="space-y-1 mb-4">
                                    <h3 className={`font-black text-lg leading-tight tracking-tight ${task.status === "Terminé" ? "text-[#6B6F6D] line-through decoration-2" : "text-[#0F1110]"}`}>
                                        {task.title}
                                    </h3>
                                    <div className="flex items-center gap-2 text-[#6B6F6D] text-xs font-bold">
                                        {getTypeIcon(task.type)}
                                        <span>{task.type}</span>
                                        <span>•</span>
                                        <span className={new Date(task.deadline) < new Date() && task.status !== "Terminé" ? "text-red-500" : ""}>
                                            {format(new Date(task.deadline), "dd MMM HH:mm", { locale: fr })}
                                        </span>
                                    </div>
                                </div>

                                {task.lead && (
                                    <button
                                        onClick={() => onSelectLead(task.lead)}
                                        className="w-full mt-4 flex items-center justify-between p-4 rounded-2xl bg-[#F4F5F3] hover:bg-[#E6E8E4] transition-colors group/lead"
                                    >
                                        <div className="text-left">
                                            <p className="text-[9px] font-black uppercase tracking-[0.2em] text-[#6B6F6D] leading-none mb-1">Prospect lié</p>
                                            <p className="text-sm font-black text-[#0F1110] truncate w-40">{task.lead.name}</p>
                                        </div>
                                        <ArrowUpRight className="w-4 h-4 text-[#6B6F6D] transition-transform group-hover/lead:translate-x-0.5 group-hover/lead:-translate-y-0.5" />
                                    </button>
                                )}
                            </motion.div>
                        ))}
                    </AnimatePresence>
                </div>
            )}

            <DeleteConfirmDialog
                open={!!taskToDeleteId}
                onOpenChange={(open) => !open && setTaskToDeleteId(null)}
                onConfirm={() => taskToDeleteId && deleteTask(taskToDeleteId)}
                title="Supprimer la tâche"
                description="Voulez-vous vraiment supprimer cette tâche ? Cette action est irréversible."
            />

            <TaskModal
                isOpen={showAddModal || !!editingTask}
                task={editingTask}
                onClose={() => {
                    setShowAddModal(false);
                    setEditingTask(null);
                }}
                onTaskSaved={() => {
                    fetchTasks();
                    setShowAddModal(false);
                    setEditingTask(null);
                    onRefresh();
                }}
            />
        </div>
    );
}

// TaskModal was moved to a separate file

const ClipboardListIcon = ({ className }: { className?: string }) => (
    <svg
        xmlns="http://www.w3.org/2000/svg"
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
    >
        <rect width="8" height="4" x="8" y="2" rx="1" ry="1" />
        <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
        <path d="M12 11h4" />
        <path d="M12 16h4" />
        <path d="M8 11h.01" />
        <path d="M8 16h.01" />
    </svg>
);
