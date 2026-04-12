import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
    try {
        const supabase = await createClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

        const body = await request.json();
        const { headers, rows, mapping } = body;

        if (!headers || !rows || !mapping) {
            return NextResponse.json({ error: "Missing headers, rows, or mapping" }, { status: 400 });
        }

        // Mapping is expected to be: { csvHeader: fieldName }
        // fieldName can be "name", "phone", "email", "company", "notes", or "custom"

        const leads = rows.map((row: Record<string, string>) => {
            const data: any = {
                user_id: user.id,
                name: "Inconnu",
                phone: "",
                email: null,
                company: null,
                notes: null,
                custom_fields: {} as Record<string, string>,
                status: "new",
            };

            // Process based on user mapping
            for (const [header, field] of Object.entries(mapping)) {
                const value = row[header];
                if (!value) continue;

                if (field === "name") data.name = value;
                else if (field === "phone") data.phone = value;
                else if (field === "email") data.email = value;
                else if (field === "company") data.company = value;
                else if (field === "notes") {
                    data.notes = data.notes ? `${data.notes}\n${value}` : value;
                }
                else if (field === "custom") {
                    data.custom_fields[header] = value;
                }
            }

            // Also capture any headers NOT in the mapping as custom fields (safety)
            for (const header of headers) {
                if (!mapping[header] && row[header]) {
                    data.custom_fields[header] = row[header];
                }
            }

            return data;
        });

        const validLeads = leads.filter((l: { phone: string }) => l.phone.trim() !== "");

        if (validLeads.length === 0) {
            return NextResponse.json({ error: "No valid leads found (missing phone numbers)" }, { status: 400 });
        }

        // Quota check
        const currentCount = await prisma.lead.count({ where: { user_id: user.id } });
        if (currentCount >= 2000) {
            return NextResponse.json({ error: "Quota de 2000 contacts atteint." }, { status: 403 });
        }
        if (currentCount + validLeads.length > 2000) {
            return NextResponse.json({ error: `L'import de ${validLeads.length} contacts dépasserait votre quota (actuel: ${currentCount}/2000).` }, { status: 403 });
        }

        const result = await prisma.lead.createMany({ data: validLeads });

        return NextResponse.json({ imported: result.count });
    } catch (error) {
        console.error("CSV import error:", error);
        return NextResponse.json({ error: "Failed to import CSV" }, { status: 500 });
    }
}
