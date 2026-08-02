import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await auth();
  if (!session?.user?.isAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const [userCount, missionCompletions, topPlayers, recentUsers] = await Promise.all([
    prisma.user.count(),
    prisma.missionProgress.count({ where: { completed: true } }),
    prisma.playerProfile.findMany({
      orderBy: { kiasuPoints: "desc" },
      take: 10,
      select: { displayName: true, kiasuPoints: true, respect: true, userId: true },
    }),
    prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      take: 15,
      select: { id: true, email: true, name: true, createdAt: true, isAdmin: true },
    }),
  ]);

  return NextResponse.json({ userCount, missionCompletions, topPlayers, recentUsers });
}
