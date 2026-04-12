import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";

async function getUserId(request: NextRequest): Promise<string | null> {
    try {
        const supabase = await createClient();
        const { data: { user } } = await supabase.auth.getUser();
        return user?.id ?? null;
    } catch {
        return null;
    }
}

export async function GET(request: NextRequest) {
    try {
        const userId = await getUserId(request);
        if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

        const { searchParams } = new URL(request.url);
        const fetchAll = searchParams.get("all") === "true";
        const fetchContacts = searchParams.get("contacts") === "true";

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const closedStatuses = [
            "RDV obtenu",
            "Déjà client",
            "Mauvais numéro",
            "Pas intéressé",
        ];

        const where: any = { user_id: userId };

        if (!fetchContacts) {
            where.status = { notIn: closedStatuses };
            if (!fetchAll) {
                where.OR = [
                    { next_call_date: null },
                    { next_call_date: { lte: new Date(today.getTime() + 86400000 - 1) } },
                ];
            }
        }

        const leads = await prisma.lead.findMany({
            where,
            orderBy: [
                { next_call_date: "asc" },
                { created_at: "asc" },
            ],
        });

        return NextResponse.json(leads);
    } catch (error) {
        console.error("Error fetching leads:", error);
        return NextResponse.json({ error: "Failed to fetch leads" }, { status: 500 });
    }
}

export async function POST(request: NextRequest) {
    try {
        const userId = await getUserId(request);
        if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

        const body = await request.json();
        const { name, phone, email, company, notes, status, next_call_date, custom_fields } = body;

        // Quota check
        const currentCount = await prisma.lead.count({ where: { user_id: userId } });
        if (currentCount >= 2000) {
            return NextResponse.json({ error: "Quota de 2000 contacts atteint." }, { status: 403 });
        }

        const lead = await prisma.lead.create({
            data: {
                user_id: userId,
                name,
                phone,
                email,
                company,
                notes,
                status: status || "new",
                next_call_date: next_call_date ? new Date(next_call_date) : null,
                custom_fields: custom_fields || {},
            },
        });

        return NextResponse.json(lead);
    } catch (error) {
        console.error("Error creating lead:", error);
        return NextResponse.json({ error: "Failed to create lead" }, { status: 500 });
    }
}

export async function DELETE(request: NextRequest) {
    try {
        const userId = await getUserId(request);
        if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

        const body = await request.json();
        const { ids } = body;

        if (!Array.isArray(ids)) {
            return NextResponse.json({ error: "IDs must be an array" }, { status: 400 });
        }

        await prisma.lead.deleteMany({
            where: {
                id: { in: ids },
                user_id: userId, // Safety: only delete own leads
            },
        });

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Error deleting leads:", error);
        return NextResponse.json({ error: "Failed to delete leads" }, { status: 500 });
    }
}
