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

        const tasks = await prisma.task.findMany({
            where: { user_id: userId },
            include: { lead: true },
            orderBy: { deadline: "asc" },
        });

        console.log(`Fetched ${tasks.length} tasks for user ${userId}`);
        return NextResponse.json(tasks);
    } catch (error) {
        console.error("Error fetching tasks detailed:", error);
        return NextResponse.json({ error: "Failed to fetch tasks", details: error instanceof Error ? error.message : String(error) }, { status: 500 });
    }
}

export async function POST(request: NextRequest) {
    try {
        const userId = await getUserId(request);
        if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

        const body = await request.json();
        const { title, status, type, priority, deadline, lead_id } = body;

        const task = await prisma.task.create({
            data: {
                user_id: userId,
                title,
                status: status || "À faire",
                type: type || "Autre",
                priority: priority || "Moyenne",
                deadline: new Date(deadline),
                lead_id: lead_id ? Number(lead_id) : null,
            },
            include: { lead: true },
        });

        console.log(`Task created successfully: ${task.id} for user ${userId}`);
        return NextResponse.json(task, { status: 201 });
    } catch (error) {
        console.error("Error creating task detailed:", error);
        return NextResponse.json({
            error: "Failed to create task",
            details: error instanceof Error ? error.message : String(error)
        }, { status: 500 });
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

        await prisma.task.deleteMany({
            where: {
                id: { in: ids },
                user_id: userId,
            },
        });

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Error deleting tasks:", error);
        return NextResponse.json({ error: "Failed to delete tasks" }, { status: 500 });
    }
}
