"use client";

import { useState, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import CsvImport from "@/components/CsvImport";
import LeadsDashboard from "@/components/LeadsDashboard";
import LeadModal from "@/components/LeadModal";
import { Phone, RefreshCw, BarChart3, List, Calendar as CalendarIcon, PieChart as PieChartIcon, Users, LogOut, Sparkles, ClipboardList, Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import GanttView from "@/components/GanttView";
import AnalyticsView from "@/components/AnalyticsView";
import ContactsView from "@/components/ContactsView";
import TasksView from "@/components/TasksView";
import NotificationBar from "@/components/NotificationBar";
import NotificationManager from "@/components/NotificationManager";

import { AnimatePresence, motion } from "framer-motion";
import { Skeleton } from "@/components/ui/skeleton";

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
  created_at: string;
  updated_at: string;
}

interface AnalyticsData {
  totalLeads: number;
  totalProcessed: number;
  rdvObtenu: number;
  nrpCount: number;
  statsByStatus: Record<string, number>;
  transformationRate: number;
}

const TableSkeleton = () => (
  <div className="space-y-4">
    <div className="flex gap-4 mb-4">
      <Skeleton className="h-10 flex-1" />
      <Skeleton className="h-10 w-32" />
    </div>
    <div className="rounded-xl border border-border/50 overflow-hidden">
      <div className="p-4 border-b border-border/50 bg-muted/20">
        <div className="flex gap-4">
          <Skeleton className="h-4 w-1/4" />
          <Skeleton className="h-4 w-1/4" />
          <Skeleton className="h-4 w-1/4" />
          <Skeleton className="h-4 w-1/4" />
        </div>
      </div>
      {[...Array(5)].map((_, i) => (
        <div key={i} className="p-4 border-b border-border/30 flex gap-4">
          <Skeleton className="h-4 w-1/4" />
          <Skeleton className="h-4 w-1/4" />
          <Skeleton className="h-4 w-1/4" />
          <Skeleton className="h-4 w-1/4" />
        </div>
      ))}
    </div>
  </div>
);

export default function Home() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [cacheLeads, setCacheLeads] = useState<Lead[]>([]); // UI Cache
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [totalLeadCount, setTotalLeadCount] = useState<number | null>(null);
  const [view, setView] = useState("list");
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const supabase = createClient();
  const router = useRouter();

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      setUserEmail(user?.email ?? null);
    });
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push("/auth/login");
  };

  // Analytics State
  const [analyticsRange, setAnalyticsRange] = useState("all");
  const [analyticsData, setAnalyticsData] = useState<AnalyticsData | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);

  const fetchLeads = useCallback(async (silent = false, all = false, contacts = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    try {
      let url = `/api/leads?`;
      if (all) url += "all=true&";
      if (contacts) url += "contacts=true&";

      const res = await fetch(url);
      const data = await res.json();
      if (Array.isArray(data)) {
        setLeads(data);
        setCacheLeads(data); // Update cache
      } else {
        console.error("API returned non-array data:", data);
        setLeads([]);
      }
    } catch (e) {
      console.error("Fetch leads failed:", e);
      setLeads([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const fetchTotalCount = useCallback(async () => {
    try {
      const res = await fetch("/api/leads/count");
      const data = await res.json();
      if (typeof data.count === "number") {
        setTotalLeadCount(data.count);
      }
    } catch (e) {
      console.error("Fetch total count failed:", e);
    }
  }, []);

  useEffect(() => {
    fetchTotalCount();
  }, [fetchTotalCount]);

  const fetchAnalytics = useCallback(async (range: string) => {
    setAnalyticsLoading(true);
    try {
      const res = await fetch(`/api/analytics?range=${range}`);
      const data = await res.json();
      setAnalyticsData(data);
    } catch (e) {
      console.error("Fetch analytics failed:", e);
    } finally {
      setAnalyticsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (view === "analytics") {
      fetchAnalytics(analyticsRange);
    } else {
      fetchLeads(false, view === "gantt", view === "contacts");
    }
  }, [fetchLeads, fetchAnalytics, view, analyticsRange]);

  const handleLeadUpdate = useCallback(() => {
    if (view === "analytics") {
      fetchAnalytics(analyticsRange);
    } else {
      fetchLeads(true, view === "gantt", view === "contacts");
    }
    fetchTotalCount();
    setSelectedLead(null);
  }, [fetchLeads, fetchAnalytics, fetchTotalCount, view, analyticsRange]);

  const today = new Date().toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      {/* Sidebar - Narrow & Dark (#0F1110) */}
      <aside className="w-16 sm:w-20 bg-[#0F1110] flex flex-col items-center py-8 gap-8 border-r border-white/10 z-50">
        <div className="w-10 h-10 rounded-xl bg-[#D9F06B] flex items-center justify-center shadow-lg shadow-[#D9F06B]/20">
          <Phone className="w-5 h-5 text-[#0F1110]" />
        </div>

        <nav className="flex-1 flex flex-col gap-4">
          <button
            onClick={() => setView("list")}
            className={`p-3 rounded-xl transition-all duration-200 ${view === "list" ? "bg-[#D9F06B] text-[#0F1110]" : "text-white/40 hover:text-white hover:bg-white/5"}`}
            title="Liste"
          >
            <List className="w-5 h-5" />
          </button>
          <button
            onClick={() => setView("gantt")}
            className={`p-3 rounded-xl transition-all duration-200 ${view === "gantt" ? "bg-[#D9F06B] text-[#0F1110]" : "text-white/40 hover:text-white hover:bg-white/5"}`}
            title="Timeline"
          >
            <CalendarIcon className="w-5 h-5" />
          </button>
          <button
            onClick={() => setView("analytics")}
            className={`p-3 rounded-xl transition-all duration-200 ${view === "analytics" ? "bg-[#D9F06B] text-[#0F1110]" : "text-white/40 hover:text-white hover:bg-white/5"}`}
            title="Analytics"
          >
            <PieChartIcon className="w-5 h-5" />
          </button>
          <button
            onClick={() => setView("contacts")}
            className={`p-3 rounded-xl transition-all duration-200 ${view === "contacts" ? "bg-[#D9F06B] text-[#0F1110]" : "text-white/40 hover:text-white hover:bg-white/5"}`}
            title="Contacts"
          >
            <Users className="w-5 h-5" />
          </button>
          <button
            onClick={() => setView("tasks")}
            className={`p-3 rounded-xl transition-all duration-200 ${view === "tasks" ? "bg-[#D9F06B] text-[#0F1110]" : "text-white/40 hover:text-white hover:bg-white/5"}`}
            title="Tâches"
          >
            <ClipboardList className="w-5 h-5" />
          </button>
        </nav>

        <div className="flex flex-col gap-4 items-center">
          <Button
            variant="ghost"
            size="icon"
            className="text-white/40 hover:text-white hover:bg-white/5"
            onClick={() => fetchLeads(true, view === "gantt")}
            disabled={refreshing}
          >
            <RefreshCw className={`w-5 h-5 ${refreshing ? "animate-spin" : ""}`} />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="text-white/40 hover:text-[#D9F06B] hover:bg-white/5"
            onClick={async () => {
              if (confirm("Voulez-vous supprimer les doublons par numéro de téléphone ?")) {
                const res = await fetch("/api/leads/purge-duplicates", { method: "POST" });
                const data = await res.json();
                alert(data.message || "Nettoyage terminé");
                fetchLeads(true);
              }
            }}
            title="Supprimer les doublons"
          >
            <Sparkles className="w-5 h-5" />
          </Button>
          <div className="h-px w-8 bg-white/10 mx-auto" />
          <Button
            variant="ghost"
            size="icon"
            className="text-white/40 hover:text-destructive hover:bg-destructive/10"
            onClick={handleLogout}
            title="Se déconnecter"
          >
            <LogOut className="w-5 h-5" />
          </Button>
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex-1 flex flex-col overflow-hidden relative">
        {/* Minimalist Header */}
        <header className="h-16 flex items-center justify-between px-8 bg-white/50 backdrop-blur-md border-b border-[#E6E8E4] z-10">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[#0F1110]">PhoneCRM</h1>
            <p className="text-xs font-semibold text-[#6B6F6D] uppercase tracking-wider">{today}</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-2 bg-[#F4F5F3] px-3 py-1.5 rounded-full border border-[#E6E8E4]">
              <div className={`w-1.5 h-1.5 rounded-full ${totalLeadCount !== null && totalLeadCount >= 2000 ? "bg-red-500" : "bg-[#D9F06B]"} animate-pulse`} />
              <span className={`text-xs font-bold ${totalLeadCount !== null && totalLeadCount >= 2000 ? "text-red-600" : "text-[#0F1110]"}`}>
                {totalLeadCount !== null ? `${totalLeadCount} / 2000 contacts` : "Chargement..."}
              </span>
            </div>
            <CsvImport onImport={() => {
                fetchLeads(true, view === "gantt");
                fetchTotalCount();
            }} minimalist={true} />
          </div>
        </header>

        <NotificationBar onSelectLead={setSelectedLead} />
        <NotificationManager onOpenLead={setSelectedLead} />

        {/* Scrollable View Area */}
        <main className="flex-1 overflow-y-auto p-8 custom-scrollbar">
          <div className="max-w-7xl mx-auto h-full">
            <AnimatePresence mode="wait">
              <motion.div
                key={view}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className="h-full"
              >
                {view === "list" && (
                  <div className="h-full">
                    {loading && cacheLeads.length === 0 ? <TableSkeleton /> : (
                      <div className="grid grid-cols-1 gap-6">
                        <LeadsDashboard
                          leads={loading ? cacheLeads : leads}
                          onSelectLead={setSelectedLead}
                          onRefresh={handleLeadUpdate}
                        />
                      </div>
                    )}
                  </div>
                )}

                {view === "gantt" && (
                  <div className="bg-white rounded-3xl border border-[#E6E8E4] shadow-sm p-6">
                    {loading && cacheLeads.length === 0 ? <TableSkeleton /> : (
                      <GanttView leads={loading ? cacheLeads : leads} onSelectLead={setSelectedLead} />
                    )}
                  </div>
                )}

                {view === "contacts" && (
                  <div className="h-full">
                    {loading && cacheLeads.length === 0 ? <TableSkeleton /> : (
                      <ContactsView
                        leads={loading ? cacheLeads : leads}
                        onSelectLead={setSelectedLead}
                        onRefresh={handleLeadUpdate}
                      />
                    )}
                  </div>
                )}

                {view === "tasks" && (
                  <div className="h-full">
                    <TasksView onSelectLead={setSelectedLead} onRefresh={handleLeadUpdate} />
                  </div>
                )}

                {view === "analytics" && (
                  <div className="h-full">
                    {analyticsLoading ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                        {[...Array(4)].map((_, i) => (
                          <Skeleton key={i} className="h-32 w-full rounded-2xl" />
                        ))}
                        <Skeleton className="h-[400px] col-span-full rounded-3xl" />
                      </div>
                    ) : analyticsData ? (
                      <AnalyticsView
                        data={analyticsData}
                        range={analyticsRange}
                        onRangeChange={setAnalyticsRange}
                        onSelectLead={setSelectedLead}
                      />
                    ) : (
                      <div className="flex items-center justify-center h-full text-[#6B6F6D]">
                        <p className="text-sm font-medium">Aucune donnée disponible.</p>
                      </div>
                    )}
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
      </div>

      <LeadModal
        lead={selectedLead}
        onClose={() => setSelectedLead(null)}
        onUpdate={handleLeadUpdate}
      />
    </div>
  );
}
