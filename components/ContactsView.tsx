"use client";

import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Skeleton } from "@/components/ui/skeleton";
import DeleteConfirmDialog from "./DeleteConfirmDialog";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
    Search,
    Filter,
    Phone,
    Mail,
    Building2,
    Calendar,
    ChevronUp,
    ChevronDown,
    MoreHorizontal,
    Trash2,
    X
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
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

interface ContactsViewProps {
    leads: Lead[];
    onSelectLead: (lead: Lead) => void;
    onRefresh: () => void;
}

export default function ContactsView({ leads, onSelectLead, onRefresh }: ContactsViewProps) {
    const { toast } = useToast();
    const [search, setSearch] = useState("");
    const [sortField, setSortField] = useState<keyof Lead>("name");
    const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
    const [selectedIds, setSelectedIds] = useState<number[]>([]);
    const [deleting, setDeleting] = useState(false);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

    const handleSort = (field: keyof Lead) => {
        if (sortField === field) {
            setSortOrder(sortOrder === "asc" ? "desc" : "asc");
        } else {
            setSortField(field);
            setSortOrder("asc");
        }
    };

    const filteredLeads = leads
        .filter((l) => {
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
            const aValue = a[sortField] || "";
            const bValue = b[sortField] || "";
            if (aValue < bValue) return sortOrder === "asc" ? -1 : 1;
            if (aValue > bValue) return sortOrder === "asc" ? 1 : -1;
            return 0;
        });

    const toggleSelectAll = () => {
        if (selectedIds.length === filteredLeads.length) {
            setSelectedIds([]);
        } else {
            setSelectedIds(filteredLeads.map(l => l.id));
        }
    };

    const toggleSelect = (id: number) => {
        setSelectedIds(prev =>
            prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
        );
    };

    const confirmDelete = async () => {
        const idsToDelete = [...selectedIds];
        setShowDeleteConfirm(false);
        setDeleting(true);
        try {
            const res = await fetch("/api/leads", {
                method: "DELETE",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ ids: idsToDelete }),
            });
            if (res.ok) {
                toast({
                    title: "Suppression réussie",
                    description: `${idsToDelete.length} contact(s) ont été supprimés.`,
                });
                setSelectedIds([]);
                onRefresh();
            } else {
                throw new Error("Delete failed");
            }
        } catch (e) {
            console.error("Delete failed:", e);
            toast({
                title: "Erreur",
                description: "Échec de la suppression des contacts.",
                variant: "destructive",
            });
        } finally {
            setDeleting(false);
        }
    };

    const getStatusBadge = (status: string) => {
        const variants: Record<string, string> = {
            new: "bg-[#D9F06B] text-[#0F1110] border-none",
            NRP: "bg-orange-500/10 text-orange-500 border-none",
            "Message vocal laissé": "bg-yellow-500/10 text-yellow-600 border-none",
            Rappeler: "bg-purple-500/10 text-purple-600 border-none",
            "Call passé": "bg-cyan-500/10 text-cyan-600 border-none",
            "RDV obtenu": "bg-emerald-500/10 text-emerald-600 border-none",
            "Déjà client": "bg-emerald-500/10 text-emerald-600 border-none",
            "Mauvais numéro": "bg-red-500/10 text-red-600 border-none",
            "Pas intéressé": "bg-[#F4F5F3] text-[#6B6F6D] border-none",
        };

        const labels: Record<string, string> = {
            new: "Nouveau",
            NRP: "NRP",
            "Message vocal laissé": "Vocal",
            Rappeler: "Rappel",
            "Call passé": "Appelé",
            "RDV obtenu": "RDV",
            "Déjà client": "Client",
            "Mauvais numéro": "Faux n°",
            "Pas intéressé": "KO",
        };

        return (
            <Badge className={`${variants[status] || "bg-[#F4F5F3] text-[#6B6F6D]"} font-black text-[9px] uppercase tracking-widest px-2 py-0.5 h-5 rounded-full shadow-sm`}>
                {labels[status] || status}
            </Badge>
        );
    };

    return (
        <div className="space-y-8">
            {/* Search and Filters */}
            <div className="flex flex-col sm:flex-row gap-6 items-center justify-between">
                <div className="relative w-full sm:w-[450px] group">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6B6F6D] transition-colors group-focus-within:text-[#0F1110]" />
                    <Input
                        placeholder="Rechercher par nom, société, téléphone..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="pl-11 pr-10 h-12 bg-white border-[#E6E8E4] rounded-2xl text-sm placeholder:text-[#6B6F6D]/50 focus-visible:ring-1 focus-visible:ring-[#0F1110] focus-visible:border-[#0F1110] shadow-sm transition-all"
                    />
                    {search && (
                        <button
                            onClick={() => setSearch("")}
                            className="absolute right-4 top-1/2 -translate-y-1/2 p-2 hover:bg-[#F4F5F3] rounded-full text-[#6B6F6D] transition-colors"
                        >
                            <X className="w-3.5 h-3.5" />
                        </button>
                    )}
                </div>
                <div className="flex items-center gap-6">
                    <AnimatePresence>
                        {selectedIds.length > 0 && (
                            <motion.div
                                initial={{ opacity: 0, x: 20 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: 20 }}
                                className="flex items-center gap-3"
                            >
                                <span className="text-[10px] font-black uppercase tracking-widest text-[#0F1110]">
                                    {selectedIds.length} sélectionné(s)
                                </span>
                                <Button
                                    variant="destructive"
                                    size="sm"
                                    className="h-9 px-4 rounded-xl gap-2 font-bold shadow-lg shadow-red-500/10"
                                    onClick={() => setShowDeleteConfirm(true)}
                                    disabled={deleting}
                                >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    Supprimer
                                </Button>
                            </motion.div>
                        )}
                    </AnimatePresence>
                    <div className="flex flex-col items-end">
                        <span className="text-[10px] font-black uppercase tracking-widest text-[#6B6F6D] leading-none">Total</span>
                        <span className="text-xl font-black text-[#0F1110] leading-none mt-1">{filteredLeads.length}</span>
                    </div>
                </div>
            </div>

            {/* Table Bento Container */}
            <div className="rounded-[32px] border border-[#E6E8E4] bg-white shadow-xl shadow-[#0F1110]/2 overflow-hidden">
                <Table>
                    <TableHeader className="bg-[#F4F5F3]/50">
                        <TableRow className="hover:bg-transparent border-[#E6E8E4]">
                            <TableHead className="w-[60px] pl-6">
                                <Checkbox
                                    checked={selectedIds.length > 0 && selectedIds.length === filteredLeads.length}
                                    onCheckedChange={toggleSelectAll}
                                    className="rounded-md border-[#E6E8E4] data-[state=checked]:bg-[#0F1110] data-[state=checked]:border-[#0F1110]"
                                />
                            </TableHead>
                            <TableHead className="w-[300px] cursor-pointer group" onClick={() => handleSort("name")}>
                                <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-[#6B6F6D] group-hover:text-[#0F1110] transition-colors">
                                    Identité {sortField === "name" && (sortOrder === "asc" ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)}
                                </div>
                            </TableHead>
                            <TableHead className="cursor-pointer group" onClick={() => handleSort("company")}>
                                <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-[#6B6F6D] group-hover:text-[#0F1110] transition-colors">
                                    Entreprise {sortField === "company" && (sortOrder === "asc" ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)}
                                </div>
                            </TableHead>
                            <TableHead className="text-[10px] font-black uppercase tracking-widest text-[#6B6F6D]">Contact</TableHead>
                            <TableHead className="cursor-pointer text-[10px] font-black uppercase tracking-widest text-[#6B6F6D]" onClick={() => handleSort("status")}>
                                Statut
                            </TableHead>
                            <TableHead className="text-right pr-6 text-[10px] font-black uppercase tracking-widest text-[#6B6F6D]">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        <AnimatePresence initial={false}>
                            {filteredLeads.map((lead) => (
                                <motion.tr
                                    key={lead.id}
                                    layout
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    exit={{ opacity: 0 }}
                                    transition={{ duration: 0.2 }}
                                    className={`hover:bg-[#F4F5F3]/40 border-[#F4F5F3] transition-all group cursor-pointer ${selectedIds.includes(lead.id) ? "bg-[#D9F06B]/5" : ""}`}
                                    onClick={() => onSelectLead(lead)}
                                >
                                    <TableCell className="pl-6" onClick={e => e.stopPropagation()}>
                                        <Checkbox
                                            checked={selectedIds.includes(lead.id)}
                                            onCheckedChange={() => toggleSelect(lead.id)}
                                            className="rounded-md border-[#E6E8E4] data-[state=checked]:bg-[#0F1110] data-[state=checked]:border-[#0F1110]"
                                        />
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex flex-col">
                                            <span className="text-sm font-bold text-[#0F1110] group-hover:translate-x-0.5 transition-transform">{lead.name}</span>
                                            <span className="text-[10px] font-bold text-[#6B6F6D]/50 uppercase tracking-wide">Ajouté le {format(new Date(lead.created_at), "dd MMM yyyy", { locale: fr })}</span>
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex items-center gap-2 translate-y-0.5">
                                            {lead.company || extractCompany(lead.name) ? (
                                                <div className="flex items-center gap-1.5 px-2 py-0.5 bg-[#F4F5F3] rounded-md text-[10px] font-black text-[#6B6F6D] uppercase tracking-widest truncate max-w-[180px]">
                                                    <Building2 className="w-3 h-3" />
                                                    {lead.company || extractCompany(lead.name)}
                                                </div>
                                            ) : (
                                                <span className="text-[#6B6F6D]/30 font-black text-[10px]">——</span>
                                            )}
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex flex-col gap-1">
                                            <div className="flex items-center gap-2 text-xs font-bold text-[#0F1110]">
                                                <Phone className="w-3 h-3 text-[#6B6F6D]" />
                                                <span>{lead.phone}</span>
                                            </div>
                                            {lead.email && (
                                                <div className="flex items-center gap-2 text-[10px] font-medium text-[#6B6F6D]">
                                                    <Mail className="w-3 h-3 text-[#6B6F6D]/50" />
                                                    <span className="truncate max-w-[150px]">{lead.email}</span>
                                                </div>
                                            )}
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        {getStatusBadge(lead.status)}
                                    </TableCell>
                                    <TableCell className="text-right pr-6">
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            className="h-9 px-4 text-[10px] font-black uppercase tracking-widest gap-2 opacity-0 group-hover:opacity-100 group-hover:bg-[#0F1110] group-hover:text-white rounded-xl transition-all shadow-sm"
                                            onClick={() => onSelectLead(lead)}
                                        >
                                            <Phone className="w-3.5 h-3.5" />
                                            Gérer
                                        </Button>
                                    </TableCell>
                                </motion.tr>
                            ))}
                        </AnimatePresence>
                        {filteredLeads.length === 0 && (
                            <TableRow>
                                <TableCell colSpan={6} className="h-64 text-center">
                                    <div className="flex flex-col items-center justify-center space-y-4">
                                        <div className="w-16 h-16 bg-[#F4F5F3] rounded-2xl flex items-center justify-center mb-2">
                                            <Search className="w-8 h-8 text-[#0F1110]/20" />
                                        </div>
                                        {search ? (
                                            <>
                                                <p className="text-xl font-black text-[#0F1110]">Aucun résultat pour "{search}"</p>
                                                <p className="text-sm text-[#6B6F6D] font-medium max-w-xs mx-auto">Vérifiez l'orthographe ou essayez un autre critère.</p>
                                                <Button
                                                    variant="outline"
                                                    className="rounded-full border-[#E6E8E4] px-6 mt-2"
                                                    onClick={() => setSearch("")}
                                                >
                                                    Effacer la recherche
                                                </Button>
                                            </>
                                        ) : (
                                            <p className="text-sm font-black uppercase tracking-widest text-[#6B6F6D]/50">Aucun contact trouvé</p>
                                        )}
                                    </div>
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </div>

            <DeleteConfirmDialog
                open={showDeleteConfirm}
                onOpenChange={setShowDeleteConfirm}
                onConfirm={confirmDelete}
                title={`Supprimer ${selectedIds.length} contact(s)`}
                description={`Êtes-vous sûr de vouloir supprimer ${selectedIds.length} contact(s) ? Cette opération est irréversible.`}
                loading={deleting}
            />
        </div>
    );
}
