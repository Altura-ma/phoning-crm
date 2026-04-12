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

export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const userId = await getUserId(request);
        if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

        const { id } = await params;
        const body = await request.json();
        const { title, status, type, priority, deadline, lead_id } = body;

        const updateData: any = {};
        if (title !== undefined) updateData.title = title;
        if (status !== undefined) updateData.status = status;
        if (type !== undefined) updateData.type = type;
        if (priority !== undefined) updateData.priority = priority;
        if (deadline !== undefined) updateData.deadline = new Date(deadline);
        if (lead_id !== undefined) updateData.lead_id = lead_id ? Number(lead_id) : null;

        const task = await prisma.task.update({
            where: {
                id: Number(id),
                user_id: userId,
            },
            data: updateData,
            include: { lead: true },
        });

        // SPECIAL INTEGRATION: If call type task is marked as Terminé, update lead status
        if (task.status === "Terminé" && task.type === "Appel" && task.lead_id) {
            await prisma.lead.update({
                where: { id: task.lead_id },
                data: { status: "Appel réalisé" },
            });
        }

        return NextResponse.json(task);
    } catch (error) {
        console.error("Error updating task:", error);
        return NextResponse.json({ error: "Failed to update task" }, { status: 500 });
    }
}

export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const userId = await getUserId(request);
        if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

        const { id } = await params;
        await prisma.task.delete({
            where: {
                id: Number(id),
                user_id: userId,
            },
        });

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Error deleting task:", error);
        return NextResponse.json({ error: "Failed to delete task" }, { status: 500 });
    }
}
