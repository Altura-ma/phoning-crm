import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { startOfWeek, startOfMonth, subDays } from "date-fns";

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const range = searchParams.get("range") || "all"; // all, week, month

        let startDate: Date | undefined;
        if (range === "week") {
            startDate = startOfWeek(new Date(), { weekStartsOn: 1 });
        } else if (range === "month") {
            startDate = startOfMonth(new Date());
        }

        const where: any = {};
        if (startDate) {
            where.updated_at = {
                gte: startDate,
            };
        }

        interface Lead {
            id: number;
            name: string;
            phone: string;
            company: string | null;
            status: string;
            updated_at: Date;
        }

        const leads = await prisma.lead.findMany({
            where,
            select: {
                id: true,
                name: true,
                phone: true,
                company: true,
                status: true,
                updated_at: true,
            }
        }) as unknown as Lead[];

        // Aggregations
        const statsByStatus = leads.reduce((acc: Record<string, number>, lead: Lead) => {
            acc[lead.status] = (acc[lead.status] || 0) + 1;
            return acc;
        }, {});

        const totalLeads = leads.length;
        const rdvObtenu = statsByStatus["RDV obtenu"] || 0;
        const closedStatuses = ["RDV obtenu", "Déjà client", "Mauvais numéro", "Pas intéressé"];
        const totalProcessed = leads.filter((l: Lead) => closedStatuses.includes(l.status)).length;

        // NRP rate
        const nrpCount = statsByStatus["NRP"] || 0;

        // Timeline of activity (last 7 days if range is week, etc.)
        // For simplicity, we'll return the status counts and basic metrics

        return NextResponse.json({
            totalLeads,
            totalProcessed,
            rdvObtenu,
            nrpCount,
            statsByStatus,
            transformationRate: totalProcessed > 0 ? (rdvObtenu / totalProcessed) * 100 : 0,
            leads, // Include the leads for drill-down
        });
    } catch (error) {
        console.error("Analytics API error:", error);
        return NextResponse.json({ error: "Failed to fetch analytics" }, { status: 500 });
    }
}
