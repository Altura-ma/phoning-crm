import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";
import { addDays } from "date-fns";

const CLOSED_STATUSES = [
    "RDV obtenu",
    "Déjà client",
    "Mauvais numéro",
    "Pas intéressé",
];

const POSTPONE_5_DAYS = ["NRP", "Message vocal laissé"];

async function getUserId(): Promise<string | null> {
    try {
        const supabase = await createClient();
        const { data: { user } } = await supabase.auth.getUser();
        return user?.id ?? null;
    } catch {
        return null;
    }
}

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const userId = await getUserId();
        if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

        const { id } = await params;
        const lead = await prisma.lead.findFirst({
            where: { id: parseInt(id), user_id: userId },
            include: {
                interactions: {
                    orderBy: {
                        created_at: "desc",
                    },
                },
                tasks: {
                    where: {
                        status: { not: "Terminé" }
                    },
                    orderBy: {
                        deadline: "asc",
                    },
                },
            },
        });
        if (!lead) {
            console.warn(`Lead ${id} not found for user ${userId}`);
            return NextResponse.json({ error: "Lead not found" }, { status: 404 });
        }
        return NextResponse.json(lead);
    } catch (error) {
        console.error("Error fetching lead detailed:", error);
        return NextResponse.json({ error: "Failed to fetch lead", details: error instanceof Error ? error.message : String(error) }, { status: 500 });
    }
}

export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const userId = await getUserId();
        if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

        const { id } = await params;
        const body = await request.json();
        const { action, notes, next_call_date, status, custom_fields } = body;

        let updateData: Record<string, unknown> = {};

        if (action) {
            if (CLOSED_STATUSES.includes(action)) {
                updateData = { status: action, next_call_date: null };
            } else if (POSTPONE_5_DAYS.includes(action)) {
                updateData = { status: action, next_call_date: addDays(new Date(), 5) };
            } else if (action === "Rappeler" && next_call_date) {
                updateData = { status: "Rappeler", next_call_date: new Date(next_call_date) };
            } else if (action === "Call passé") {
                updateData = { status: "Call passé" };
                if (next_call_date) updateData.next_call_date = new Date(next_call_date);
            } else {
                updateData = { status: action };
                if (next_call_date) updateData.next_call_date = new Date(next_call_date);
            }
        }

        if (notes !== undefined) {
            const existing = await prisma.lead.findFirst({
                where: { id: parseInt(id), user_id: userId }
            });
            updateData.notes = existing?.notes
                ? `${existing.notes}\n\n---\n${notes}`
                : notes;
        }

        if (status !== undefined) updateData.status = status;
        if (custom_fields !== undefined) updateData.custom_fields = custom_fields;

        const updated = await prisma.lead.update({
            where: { id: parseInt(id) },
            data: updateData,
        });

        // Add to history if action or notes
        if (action || (notes && notes.trim())) {
            console.log(`Creating interaction for lead ${id}: ${action}`);
            await prisma.interaction.create({
                data: {
                    lead_id: parseInt(id),
                    type: action || "Note ajoutée",
                    note: notes || null,
                    resultingStatus: updated.status,
                }
            });

            // AUTOMATION: Create task for Rappels
            const deadline = updated.next_call_date;
            if (deadline) {
                console.log(`Auto-creating task for action ${action} on lead ${id} at ${deadline}`);
                
                let title = `Appeler ${updated.name}`;
                let priority = "Moyenne";
                
                if (action === "Rappeler") {
                    title = `Rappel: ${updated.name}`;
                    priority = "Haute";
                } else if (action === "NRP") {
                    title = `NRP - Rappeler ${updated.name}`;
                    priority = "Basse";
                } else if (action === "Message vocal laissé") {
                    title = `Vocal laissé - Relance ${updated.name}`;
                    priority = "Basse";
                } else if (action === "Call passé") {
                    title = `Relance après RDV/Call: ${updated.name}`;
                }

                await prisma.task.create({
                    data: {
                        user_id: userId,
                        title,
                        type: "Appel",
                        priority: priority as any,
                        deadline: new Date(deadline),
                        lead_id: updated.id,
                    }
                });
            }
        }

        return NextResponse.json(updated);
    } catch (error) {
        console.error("Error updating lead:", error);
        return NextResponse.json({ error: "Failed to update lead" }, { status: 500 });
    }
}

export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const userId = await getUserId();
        if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

        const { id } = await params;
        await prisma.lead.delete({
            where: {
                id: parseInt(id),
                user_id: userId // Ensure user owns the lead
            }
        });
        return NextResponse.json({ success: true });
    } catch (error) {
        return NextResponse.json({ error: "Failed to delete lead" }, { status: 500 });
    }
}
