import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await auth();
  const all = await prisma.achievement.findMany({ orderBy: { id: "asc" } });

  if (!session?.user) {
    return NextResponse.json({ achievements: all.map((a) => ({ ...a, unlocked: false })) });
  }

  const unlocked = await prisma.playerAchievement.findMany({
    where: { userId: session.user.id },
    select: { achievementId: true, unlockedAt: true },
  });
  const unlockedMap = new Map(unlocked.map((u) => [u.achievementId, u.unlockedAt]));

  return NextResponse.json({
    achievements: all.map((a) => ({
      ...a,
      unlocked: unlockedMap.has(a.id),
      unlockedAt: unlockedMap.get(a.id) ?? null,
    })),
  });
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const achievementId = typeof body?.achievementId === "string" ? body.achievementId : null;
  if (!achievementId) return NextResponse.json({ error: "achievementId is required." }, { status: 400 });

  const achievement = await prisma.achievement.findUnique({ where: { id: achievementId } });
  if (!achievement) return NextResponse.json({ error: "Unknown achievement." }, { status: 404 });

  const unlock = await prisma.playerAchievement.upsert({
    where: { userId_achievementId: { userId: session.user.id, achievementId } },
    update: {},
    create: { userId: session.user.id, achievementId },
  });

  return NextResponse.json({ unlock }, { status: 201 });
}
