"use client";

import { useState, useCallback, useMemo } from "react";
import Papa from "papaparse";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Upload, CheckCircle, AlertCircle, X, FileText, Download, ArrowRight, Table as TableIcon } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface ImportResult {
    imported: number;
}

type FieldMapping = "name" | "phone" | "email" | "company" | "notes" | "custom" | "ignore";

const FIELD_OPTIONS = [
    { value: "name", label: "Nom" },
    { value: "phone", label: "Téléphone" },
    { value: "email", label: "Email" },
    { value: "company", label: "Société" },
    { value: "notes", label: "Notes" },
    { value: "custom", label: "Champ Personnalisé" },
    { value: "ignore", label: "Ignorer" },
];

const FIELD_PATTERNS: Record<string, RegExp> = {
    name: /^(nom|name|full.?name|prénom|prenom|contact|raison.?sociale|société|societe)/i,
    phone: /^(tel|phone|téléphone|telephone|mobile|portable|num|numéro|numero)/i,
    email: /^(email|e-mail|mail|courriel)/i,
    company: /^(company|entreprise|société|societe|cabinet|organisation|org|établissement)/i,
    notes: /^(note|comment|info|remarque|observation|description|detail|texte|message|divers)/i,
};

function guessMapping(header: string): FieldMapping {
    const trimmed = header.trim();
    for (const [field, pattern] of Object.entries(FIELD_PATTERNS)) {
        if (pattern.test(trimmed)) return field as FieldMapping;
    }
    return "custom";
}

import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";

export default function CsvImport({ onImport, minimalist = false }: { onImport: () => void, minimalist?: boolean }) {
    const { toast } = useToast();
    const [dragging, setDragging] = useState(false);
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState<ImportResult | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [fileName, setFileName] = useState<string | null>(null);
    const [open, setOpen] = useState(false);

    // Step 2: Mapping State
    const [headers, setHeaders] = useState<string[]>([]);
    const [rows, setRows] = useState<any[]>([]);
    const [mapping, setMapping] = useState<Record<string, FieldMapping>>({});
    const [showMapping, setShowMapping] = useState(false);

    const downloadTemplate = () => {
        const headersList = ["name", "phone", "email", "company", "notes"];
        const csvContent = headersList.join(",") + "\nNom Contact,0123456789,contact@example.com,Ma Société,Notes de prospection...";
        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", "template_leads.csv");
        link.style.visibility = "hidden";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        toast({
            title: "Template téléchargé",
            description: "Le fichier template_leads.csv est prêt.",
        });
    };

    const processFileSelection = useCallback((file: File) => {
        setFileName(file.name);
        setLoading(true);
        setError(null);
        setResult(null);

        Papa.parse(file, {
            header: true,
            skipEmptyLines: true,
            complete: (results) => {
                const parsedHeaders = results.meta.fields || [];
                const parsedRows = results.data;

                setHeaders(parsedHeaders);
                setRows(parsedRows);

                const initialMapping: Record<string, FieldMapping> = {};
                parsedHeaders.forEach(h => {
                    initialMapping[h] = guessMapping(h);
                });
                setMapping(initialMapping);
                setShowMapping(true);
                setLoading(false);
                setOpen(true); // Open dialog for mapping
            },
            error: () => {
                setError("Impossible de lire le fichier CSV.");
                setLoading(false);
            }
        });
    }, []);

    const submitImport = async () => {
        setLoading(true);
        setError(null);
        try {
            const finalMapping: Record<string, string> = {};
            Object.entries(mapping).forEach(([header, field]) => {
                if (field !== "ignore") finalMapping[header] = field;
            });

            const response = await fetch("/api/import", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ headers, rows, mapping: finalMapping }),
            });

            if (!response.ok) {
                const err = await response.json();
                throw new Error(err.error || "Import failed");
            }

            const data = await response.json();
            setResult(data);
            setShowMapping(false);
            setOpen(false);
            onImport();
            toast({
                title: "Import réussi",
                description: `${data.imported} leads ajoutés à votre base.`,
            });
        } catch (err: any) {
            setError(err.message || "Échec de l'import. Vérifiez le format du fichier.");
        } finally {
            setLoading(false);
        }
    };

    const reset = () => {
        setFileName(null);
        setHeaders([]);
        setRows([]);
        setMapping({});
        setShowMapping(false);
        setResult(null);
        setError(null);
        setOpen(false);
    };

    const ErrorBanner = () => error ? (
        <div className="mb-6 p-4 rounded-2xl bg-red-50 border border-red-100 flex items-center gap-3 text-red-600 animate-in fade-in slide-in-from-top-2">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <p className="text-sm font-bold leading-tight">{error}</p>
        </div>
    ) : null;

    const handleDrop = useCallback(
        (e: React.DragEvent) => {
            e.preventDefault();
            setDragging(false);
            const file = e.dataTransfer.files[0];
            if (file && file.name.endsWith(".csv")) processFileSelection(file);
            else setError("Veuillez importer un fichier .csv");
        },
        [processFileSelection]
    );

    const handleFileInput = useCallback(
        (e: React.ChangeEvent<HTMLInputElement>) => {
            const file = e.target.files?.[0];
            if (file) processFileSelection(file);
        },
        [processFileSelection]
    );

    const MappingDialogContent = () => (
        <div className="space-y-6 pt-4">
            <div className="overflow-hidden rounded-2xl border border-[#E6E8E4] bg-[#F4F5F3]">
                <table className="w-full text-sm text-left">
                    <thead className="bg-[#0F1110] text-white text-[10px] uppercase font-bold tracking-wider">
                        <tr>
                            <th className="px-5 py-4">Colonne CSV</th>
                            <th className="px-5 py-4">Champ PhoneCRM</th>
                            <th className="px-5 py-4 hidden sm:table-cell">Exemple</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E6E8E4]">
                        {headers.map((header) => (
                            <tr key={header} className="hover:bg-white transition-colors bg-white/50">
                                <td className="px-5 py-4 font-bold text-[#0F1110] truncate max-w-[150px]" title={header}>
                                    {header}
                                </td>
                                <td className="px-5 py-4">
                                    <select
                                        value={mapping[header]}
                                        onChange={(e) => setMapping(prev => ({ ...prev, [header]: e.target.value as FieldMapping }))}
                                        className="w-full max-w-[180px] bg-white border border-[#E6E8E4] rounded-xl py-2 px-4 text-xs font-semibold focus:ring-2 focus:ring-[#D9F06B] outline-none transition shadow-sm"
                                    >
                                        {FIELD_OPTIONS.map(opt => (
                                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                                        ))}
                                    </select>
                                </td>
                                <td className="px-5 py-4 text-xs text-[#6B6F6D] font-medium hidden sm:table-cell truncate max-w-[200px]">
                                    {rows[0]?.[header] || "-"}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <div className="flex items-center justify-between gap-6 pt-2">
                <p className="text-[11px] text-[#6B6F6D] font-medium italic leading-relaxed max-w-[280px]">
                    * Les colonnes marquées "Champ Personnalisé" apparaîtront dans les détails du prospect.
                </p>
                <div className="flex gap-3">
                    <Button variant="outline" className="rounded-xl border-[#E6E8E4] bg-white hover:bg-[#F4F5F3] px-6" onClick={reset} disabled={loading}>
                        Annuler
                    </Button>
                    <Button className="rounded-xl bg-[#D9F06B] text-[#0F1110] hover:bg-[#c9e15a] shadow-lg shadow-[#D9F06B]/20 px-8 gap-2 font-bold" onClick={submitImport} disabled={loading}>
                        {loading ? "Importation..." : <>Confirmer <ArrowRight className="w-4 h-4" /></>}
                    </Button>
                </div>
            </div>
        </div>
    );

    if (minimalist) {
        return (
            <div className="flex items-center gap-2">
                <Dialog open={open} onOpenChange={setOpen}>
                    <DialogTrigger
                        render={
                            <Button
                                variant="outline"
                                className="bg-white border-[#E6E8E4] text-[#0F1110] hover:bg-[#D9F06B] hover:border-[#D9F06B] rounded-full px-5 py-2 h-9 text-xs font-bold transition-all shadow-sm gap-2"
                            >
                                <Upload className="w-3.5 h-3.5" />
                                Import CSV
                            </Button>
                        }
                    />
                    <DialogContent className="sm:max-w-2xl bg-white rounded-3xl border-[#E6E8E4] p-8">
                        <DialogHeader>
                            <DialogTitle className="text-2xl font-black text-[#0F1110] flex items-center gap-3">
                                <div className="p-2 rounded-xl bg-[#0F1110]">
                                    <TableIcon className="w-6 h-6 text-[#D9F06B]" />
                                </div>
                                Importer des prospects
                            </DialogTitle>
                        </DialogHeader>

                        {!showMapping ? (
                            <div
                                onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                                onDragLeave={() => setDragging(false)}
                                onDrop={handleDrop}
                                className={`mt-6 relative border-2 border-dashed rounded-2xl p-12 text-center transition-all duration-300 cursor-pointer ${dragging
                                    ? "border-[#D9F06B] bg-[#D9F06B]/5 scale-[1.01]"
                                    : "border-[#E6E8E4] hover:border-[#D9F06B] bg-[#F4F5F3]/50"
                                    }`}
                                onClick={() => document.getElementById("csv-input-min")?.click()}
                            >
                                <input id="csv-input-min" type="file" accept=".csv" className="hidden" onChange={handleFileInput} />
                                <Upload className={`mx-auto w-12 h-12 mb-4 transition-colors ${dragging ? "text-[#D9F06B]" : "text-[#0F1110]/20"}`} />
                                <p className="text-sm font-bold text-[#0F1110]">Glissez votre fichier ici</p>
                                <p className="text-xs text-[#6B6F6D] mt-1 font-medium">Ou cliquez pour sélectionner un fichier CSV</p>

                                <button
                                    onClick={(e) => { e.stopPropagation(); downloadTemplate(); }}
                                    className="mt-6 inline-flex items-center gap-1.5 text-[11px] font-bold text-[#6B6F6D] hover:text-[#0F1110] transition-colors"
                                >
                                    <Download className="w-3 h-3" />
                                    Télécharger le template standard
                                </button>
                                
                                {error && (
                                    <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-100 flex items-center gap-2 text-red-600 text-xs font-bold animate-in fade-in slide-in-from-top-2">
                                        <AlertCircle className="w-4 h-4" />
                                        {error}
                                    </div>
                                )}
                            </div>
                        ) : (
                            <MappingDialogContent />
                        )}
                    </DialogContent>
                </Dialog>
            </div>
        );
    }

    return (
        <Card className="border border-[#E6E8E4] bg-white rounded-3xl shadow-sm overflow-hidden">
            <CardHeader className="p-6 pb-2">
                <div className="flex items-center justify-between">
                    <CardTitle className="text-lg font-black text-[#0F1110] flex items-center gap-3">
                        <div className="p-2 rounded-xl bg-[#0F1110]">
                            <FileText className="w-5 h-5 text-[#D9F06B]" />
                        </div>
                        Base de données prospects
                    </CardTitle>
                    <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 text-[11px] font-bold gap-2 text-[#6B6F6D] hover:text-[#0F1110] transition-colors"
                        onClick={downloadTemplate}
                    >
                        <Download className="w-3.5 h-3.5" />
                        Template
                    </Button>
                </div>
            </CardHeader>
            <CardContent className="p-6">
                <ErrorBanner />
                <div
                    onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={handleDrop}
                    className={`relative border-2 border-dashed rounded-2xl p-10 text-center transition-all duration-300 cursor-pointer ${dragging
                        ? "border-[#D9F06B] bg-[#D9F06B]/5 scale-[1.01]"
                        : "border-[#E6E8E4] hover:border-[#D9F06B] bg-[#F4F5F3]/50"
                        }`}
                    onClick={() => document.getElementById("csv-input")?.click()}
                >
                    <input id="csv-input" type="file" accept=".csv" className="hidden" onChange={handleFileInput} />
                    <Upload className={`mx-auto w-12 h-12 mb-4 transition-colors ${dragging ? "text-[#D9F06B]" : "text-[#0F1110]/20"}`} />
                    <div className="space-y-1">
                        <p className="text-base font-black text-[#0F1110]">Importer de nouveaux leads</p>
                        <p className="text-xs text-[#6B6F6D] font-medium">Glissez-déposez votre CSV ou cliquez pour explorer</p>
                    </div>
                </div>

                <Dialog open={open} onOpenChange={setOpen}>
                    <DialogContent className="sm:max-w-2xl bg-white rounded-3xl border-[#E6E8E4] p-8">
                        <DialogHeader>
                            <DialogTitle className="text-2xl font-black text-[#0F1110] flex items-center gap-3">
                                <div className="p-2 rounded-xl bg-[#0F1110]">
                                    <TableIcon className="w-6 h-6 text-[#D9F06B]" />
                                </div>
                                Mapper votre fichier
                            </DialogTitle>
                        </DialogHeader>
                        <ErrorBanner />
                        <MappingDialogContent />
                    </DialogContent>
                </Dialog>

                {result && (
                    <div className="mt-6 p-5 rounded-2xl bg-[#D9F06B]/20 border border-[#D9F06B]/30 flex items-center gap-4 animate-in fade-in slide-in-from-top-4 duration-500">
                        <div className="p-2 rounded-full bg-[#D9F06B]">
                            <CheckCircle className="w-5 h-5 text-[#0F1110]" />
                        </div>
                        <div className="flex-1">
                            <p className="font-bold text-[#0F1110]">Importation réussie !</p>
                            <p className="text-[#0F1110]/70 text-xs font-semibold">
                                {result.imported} leads ajoutés avec succès.
                            </p>
                        </div>
                        <Button variant="ghost" size="icon" onClick={reset} className="h-9 w-9 text-[#0F1110] hover:bg-[#0F1110]/5 transition-colors">
                            <X className="w-5 h-5" />
                        </Button>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
