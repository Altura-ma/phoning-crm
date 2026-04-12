import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST() {
    try {
        // 1. Fetch all leads
        const leads = await prisma.lead.findMany({
            orderBy: { updated_at: "desc" },
        });

        const seenPhoneNumbers = new Set<string>();
        const idsToDelete: number[] = [];

        for (const lead of leads) {
            const phone = lead.phone.replace(/\s/g, "");
            if (seenPhoneNumbers.has(phone)) {
                idsToDelete.push(lead.id);
            } else {
                seenPhoneNumbers.add(phone);
            }
        }

        if (idsToDelete.length > 0) {
            await prisma.lead.deleteMany({
                where: {
                    id: { in: idsToDelete },
                },
            });
        }

        return NextResponse.json({
            message: `${idsToDelete.length} doublon(s) supprimé(s).`,
            deletedCount: idsToDelete.length,
        });
    } catch (error) {
        console.error("Deduplication error:", error);
        return NextResponse.json({ error: "Failed to deduplicate leads" }, { status: 500 });
    }
}
