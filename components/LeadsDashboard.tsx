"use client";

import { useState, useMemo, memo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { format, isToday, isPast, isFuture } from "date-fns";
import { fr } from "date-fns/locale";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    Phone, Calendar, Search, ChevronUp, ChevronDown, Trash2, X
} from "lucide-react";
import { Input } from "@/components/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import DeleteConfirmDialog from "./DeleteConfirmDialog";
import { normalizeText, extractCompany } from "@/lib/utils/text";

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

interface LeadsDashboardProps {
    leads: Lead[];
    onSelectLead: (lead: Lead) => void;
    onRefresh: () => void;
}

function getStatusColor(status: string) {
    const colors: Record<string, string> = {
        new: "bg-[#D9F06B]/20 text-[#0F1110] border-[#D9F06B]/30",
        NRP: "bg-orange-500/10 text-orange-600 border-orange-500/20",
        "Message vocal laissé": "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
        Rappeler: "bg-purple-500/10 text-purple-600 border-purple-500/20",
        "Call passé": "bg-cyan-500/10 text-cyan-600 border-cyan-500/20",
        "RDV obtenu": "bg-emerald-500/20 text-emerald-700 border-emerald-500/30 font-bold",
        "Déjà client": "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
        "Mauvais numéro": "bg-red-500/10 text-red-600 border-red-500/20",
        "Pas intéressé": "bg-gray-500/10 text-gray-500 border-gray-500/20",
    };
    return colors[status] || "bg-muted/30 text-muted-foreground border-border/50";
}

function getCallDateBadge(dateStr: string | null) {
    if (!dateStr) return { label: "À appeler", cls: "bg-[#D9F06B]/20 text-[#0F1110]" };
    const d = new Date(dateStr);
    if (isPast(d) && !isToday(d)) return { label: "En retard", cls: "bg-red-500/10 text-red-600" };
    if (isToday(d)) return { label: "Aujourd'hui", cls: "bg-[#D9F06B] text-[#0F1110] font-bold" };
    return { label: format(d, "dd/MM/yyyy", { locale: fr }), cls: "bg-[#F4F5F3] text-[#6B6F6D] border-[#E6E8E4]" };
}

type SortField = "name" | "company" | "status" | "next_call_date";

const MotionRow = motion(TableRow);

const LeadsDashboard = memo(({ leads = [], onSelectLead, onRefresh }: LeadsDashboardProps) => {
    const [search, setSearch] = useState("");
    const [sortField, setSortField] = useState<SortField>("next_call_date");
    const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
    const [deletingId, setDeletingId] = useState<number | null>(null);
    const [idToDelete, setIdToDelete] = useState<number | null>(null);
    const [optimisticHiddenIds, setOptimisticHiddenIds] = useState<Set<number>>(new Set());

    const handleDeleteClick = (e: React.MouseEvent, id: number) => {
        e.stopPropagation();
        setIdToDelete(id);
    };

    const confirmDelete = async () => {
        if (!idToDelete) return;
        const id = idToDelete;

        setIdToDelete(null);
        setOptimisticHiddenIds(prev => new Set(prev).add(id));
        setDeletingId(id);

        try {
            const res = await fetch(`/api/leads/${id}`, { method: "DELETE" });
            if (res.ok) {
                onRefresh();
            } else {
                setOptimisticHiddenIds(prev => {
                    const next = new Set(prev);
                    next.delete(id);
                    return next;
                });
            }
        } catch (e) {
            console.error(e);
            setOptimisticHiddenIds(prev => {
                const next = new Set(prev);
                next.delete(id);
                return next;
            });
        } finally {
            setDeletingId(null);
        }
    };

    const handleStatusChange = async (id: number, newStatus: string) => {
        try {
            const res = await fetch(`/api/leads/${id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ status: newStatus }),
            });
            if (res.ok) {
                onRefresh();
            }
        } catch (e) {
            console.error("Failed to update status:", e);
        }
    };

    const handleSort = (field: SortField) => {
        if (sortField === field) setSortDir(d => d === "asc" ? "desc" : "asc");
        else { setSortField(field); setSortDir("asc"); }
    };

    const filtered = useMemo(() => {
        if (!Array.isArray(leads)) return [];
        return leads
            .filter(l => !optimisticHiddenIds.has(l.id))
            .filter(l => {
                const q = normalizeText(search);
                if (!q) return true;

                const name = normalizeText(l.name);
                const company = normalizeText(l.company || extractCompany(l.name) || "");
                const phone = l.phone.replace(/\s/g, "");
                const email = normalizeText(l.email || "");

                return (
                    name.includes(q) ||
                    company.includes(q) ||
                    phone.includes(q) ||
                    email.includes(q)
                );
            })
            .sort((a, b) => {
                let av: string | null = "", bv: string | null = "";
                if (sortField === "next_call_date") {
                    av = a.next_call_date; bv = b.next_call_date;
                    if (!av && !bv) return 0;
                    if (!av) return sortDir === "asc" ? -1 : 1;
                    if (!bv) return sortDir === "asc" ? 1 : -1;
                } else {
                    av = (a[sortField] ?? "") as string;
                    bv = (b[sortField] ?? "") as string;
                }
                const cmp = (av ?? "").localeCompare(bv ?? "");
                return sortDir === "asc" ? cmp : -cmp;
            });
    }, [leads, search, sortField, sortDir, optimisticHiddenIds]);

    const SortIcon = ({ field }: { field: SortField }) => {
        if (sortField !== field) return null;
        return sortDir === "asc" ? <ChevronUp className="w-3 h-3 inline ml-1" /> : <ChevronDown className="w-3 h-3 inline ml-1" />;
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center gap-4 bg-white p-2 rounded-2xl border border-[#E6E8E4] shadow-sm">
                <div className="relative flex-1 group">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6B6F6D] group-focus-within:text-[#0F1110] transition-colors" />
                    <Input
                        placeholder="Rechercher un prospect..."
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        className="pl-11 pr-10 bg-transparent border-none focus-visible:ring-0 text-sm font-medium placeholder:text-[#6B6F6D]/50 h-10"
                    />
                    {search && (
                        <button
                            onClick={() => setSearch("")}
                            className="absolute right-4 top-1/2 -translate-y-1/2 p-1 hover:bg-[#F4F5F3] rounded-full text-[#6B6F6D] transition-colors"
                        >
                            <X className="w-3 h-3" />
                        </button>
                    )}
                </div>
                <div className="h-6 w-px bg-[#E6E8E4]" />
                <div className="px-4 text-xs font-black text-[#0F1110] uppercase tracking-wider">
                    {filtered.length} Prospect{filtered.length > 1 ? "s" : ""}
                </div>
            </div>

            {filtered.length === 0 ? (
                <div className="text-center py-24 bg-white rounded-3xl border border-[#E6E8E4] border-dashed">
                    <div className="w-16 h-16 bg-[#F4F5F3] rounded-2xl flex items-center justify-center mx-auto mb-4">
                        <Search className="w-8 h-8 text-[#0F1110]/20" />
                    </div>
                    {search ? (
                        <>
                            <p className="text-xl font-black text-[#0F1110]">Aucun résultat pour "{search}"</p>
                            <p className="text-sm text-[#6B6F6D] mt-2 font-medium">Réessayez avec un autre mot-clé ou effacez la recherche.</p>
                            <Button
                                variant="outline"
                                className="mt-6 rounded-full border-[#E6E8E4] px-6"
                                onClick={() => setSearch("")}
                            >
                                Effacer la recherche
                            </Button>
                        </>
                    ) : (
                        <>
                            <p className="text-xl font-black text-[#0F1110]">Aucun prospect</p>
                            <p className="text-sm text-[#6B6F6D] mt-2 font-medium">Importez un CSV pour commencer l'aventure.</p>
                        </>
                    )}
                </div>
            ) : (
                <div className="rounded-3xl border border-[#E6E8E4] overflow-hidden bg-white shadow-sm transition-all duration-300 hover:shadow-md">
                    <Table>
                        <TableHeader>
                            <TableRow className="border-[#E6E8E4] hover:bg-transparent bg-[#F4F5F3]/50">
                                <TableHead
                                    className="cursor-pointer select-none py-4 px-6 text-[10px] font-black uppercase tracking-widest text-[#6B6F6D] hover:text-[#0F1110] transition-colors"
                                    onClick={() => handleSort("name")}
                                >
                                    Nom <SortIcon field="name" />
                                </TableHead>
                                <TableHead
                                    className="cursor-pointer select-none py-4 px-6 text-[10px] font-black uppercase tracking-widest text-[#6B6F6D] hover:text-[#0F1110] transition-colors"
                                    onClick={() => handleSort("company")}
                                >
                                    Société <SortIcon field="company" />
                                </TableHead>
                                <TableHead className="py-4 px-6 text-[10px] font-black uppercase tracking-widest text-[#6B6F6D]">Téléphone</TableHead>
                                <TableHead
                                    className="cursor-pointer select-none py-4 px-6 text-[10px] font-black uppercase tracking-widest text-[#6B6F6D] hover:text-[#0F1110] transition-colors"
                                    onClick={() => handleSort("status")}
                                >
                                    Statut <SortIcon field="status" />
                                </TableHead>
                                <TableHead
                                    className="cursor-pointer select-none py-4 px-6 text-[10px] font-black uppercase tracking-widest text-[#6B6F6D] hover:text-[#0F1110] transition-colors"
                                    onClick={() => handleSort("next_call_date")}
                                >
                                    Rappel <SortIcon field="next_call_date" />
                                </TableHead>
                                <TableHead className="w-24"></TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            <AnimatePresence initial={false}>
                                {filtered.map(lead => {
                                    const callBadge = getCallDateBadge(lead.next_call_date);
                                    return (
                                        <MotionRow
                                            key={lead.id}
                                            layout
                                            initial={{ opacity: 0 }}
                                            animate={{ opacity: 1 }}
                                            exit={{ opacity: 0, x: -20 }}
                                            className="transition-colors cursor-pointer hover:bg-[#F4F5F3]/50 group border-[#E6E8E4]"
                                            onClick={() => onSelectLead(lead)}
                                        >
                                            <TableCell className="font-bold text-[#0F1110] py-4 px-6">
                                                <div className="flex flex-col">
                                                    <span>{lead.name}</span>
                                                    {lead.email && <span className="text-[10px] font-medium text-[#6B6F6D]">{lead.email}</span>}
                                                </div>
                                            </TableCell>
                                            <TableCell className="text-[#6B6F6D] font-medium py-4 px-6">
                                                {lead.company || extractCompany(lead.name) || "—"}
                                            </TableCell>
                                            <TableCell className="py-4 px-6">
                                                <span className="font-mono text-sm font-semibold text-[#0F1110] bg-[#F4F5F3] px-2 py-1 rounded-lg">
                                                    {lead.phone}
                                                </span>
                                            </TableCell>
                                            <TableCell className="py-4 px-6">
                                                <Select
                                                    value={lead.status}
                                                    onValueChange={(val: string | null) => { if (val) handleStatusChange(lead.id, val); }}
                                                >
                                                    <SelectTrigger
                                                        className={`h-7 w-fit text-[10px] font-black uppercase tracking-tight border px-3 rounded-full ${getStatusColor(lead.status)} focus:ring-0`}
                                                        onClick={(e) => e.stopPropagation()}
                                                    >
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="new">Nouveau</SelectItem>
                                                        <SelectItem value="NRP">NRP</SelectItem>
                                                        <SelectItem value="Message vocal laissé">Vocal</SelectItem>
                                                        <SelectItem value="Rappeler">Rappeler</SelectItem>
                                                        <SelectItem value="Call passé">Appelé</SelectItem>
                                                        <SelectItem value="RDV obtenu">RDV Gagné</SelectItem>
                                                        <SelectItem value="Déjà client">Client</SelectItem>
                                                        <SelectItem value="Mauvais numéro">Erreur</SelectItem>
                                                        <SelectItem value="Pas intéressé">Négatif</SelectItem>
                                                    </SelectContent>
                                                </Select>
                                            </TableCell>
                                            <TableCell className="py-4 px-6">
                                                <Badge variant="outline" className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${callBadge.cls}`}>
                                                    <Calendar className="w-3 h-3 mr-1.5 inline" />
                                                    {callBadge.label}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="py-4 px-6">
                                                <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                    <Button
                                                        size="sm"
                                                        className="h-8 px-4 bg-[#D9F06B] text-[#0F1110] hover:bg-[#c9e15a] rounded-full font-bold text-xs shadow-sm"
                                                        onClick={e => { e.stopPropagation(); onSelectLead(lead); }}
                                                    >
                                                        Appeler
                                                    </Button>
                                                    <Button
                                                        size="sm"
                                                        variant="ghost"
                                                        className="h-8 w-8 p-0 text-[#6B6F6D] hover:text-red-600 hover:bg-red-50 rounded-full"
                                                        onClick={e => handleDeleteClick(e, lead.id)}
                                                        disabled={deletingId === lead.id}
                                                    >
                                                        <Trash2 className={`w-4 h-4 ${deletingId === lead.id ? "animate-pulse" : ""}`} />
                                                    </Button>
                                                </div>
                                            </TableCell>
                                        </MotionRow>
                                    );
                                })}
                            </AnimatePresence>
                        </TableBody>
                    </Table>
                </div>
            )}

            <DeleteConfirmDialog
                open={idToDelete !== null}
                onOpenChange={(open) => !open && setIdToDelete(null)}
                onConfirm={confirmDelete}
                description="Voulez-vous vraiment supprimer ce prospect ? Cette action est irréversible."
            />
        </div>
    );
});

LeadsDashboard.displayName = "LeadsDashboard";
export default LeadsDashboard;
