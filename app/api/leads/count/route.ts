import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
    try {
        const supabase = await createClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

        const count = await prisma.lead.count({
            where: { user_id: user.id },
        });

        return NextResponse.json({ count });
    } catch (error) {
        console.error("Error fetching lead count:", error);
        return NextResponse.json({ error: "Failed to fetch lead count" }, { status: 500 });
    }
}
