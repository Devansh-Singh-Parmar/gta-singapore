import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [profile, stats, missionProgress, inventory, cosmetics] = await Promise.all([
    prisma.playerProfile.upsert({
      where: { userId: session.user.id },
      update: {},
      create: { userId: session.user.id, displayName: session.user.name ?? "Player" },
    }),
    prisma.playerStats.upsert({
      where: { userId: session.user.id },
      update: {},
      create: { userId: session.user.id },
    }),
    prisma.missionProgress.findMany({ where: { userId: session.user.id } }),
    prisma.inventoryItem.findMany({ where: { userId: session.user.id } }),
    prisma.playerCosmetic.findMany({ where: { userId: session.user.id }, include: { cosmetic: true } }),
  ]);

  return NextResponse.json({ profile, stats, missionProgress, inventory, cosmetics });
}

// Called after a mission ends — merges rewards/progress in one round trip
// instead of the client juggling four separate PATCH calls.
export async function PATCH(req: Request) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid payload." }, { status: 400 });

  const {
    kiasuPointsDelta = 0,
    respectDelta = 0,
    chaosStars,
    missionId,
    missionPassed,
    timeMs,
    playtimeSecDelta = 0,
    npcsBumpedDelta = 0,
    distanceWalkedDelta = 0,
  } = body as {
    kiasuPointsDelta?: number;
    respectDelta?: number;
    chaosStars?: number;
    missionId?: string;
    missionPassed?: boolean;
    timeMs?: number;
    playtimeSecDelta?: number;
    npcsBumpedDelta?: number;
    distanceWalkedDelta?: number;
  };

  let bestTimeMs: number | null = null;
  if (missionId && missionPassed && typeof timeMs === "number") {
    const existing = await prisma.missionProgress.findUnique({
      where: { userId_missionId: { userId: session.user.id, missionId } },
      select: { bestTimeMs: true },
    });
    bestTimeMs = existing?.bestTimeMs != null ? Math.min(existing.bestTimeMs, timeMs) : timeMs;
  }

  const [profile, stats] = await Promise.all([
    prisma.playerProfile.upsert({
      where: { userId: session.user.id },
      update: {
        kiasuPoints: { increment: Math.round(kiasuPointsDelta) },
        respect: { increment: Math.round(respectDelta) },
        ...(typeof chaosStars === "number" ? { chaosStars } : {}),
      },
      create: {
        userId: session.user.id,
        displayName: session.user.name ?? "Player",
        kiasuPoints: Math.round(kiasuPointsDelta),
        respect: Math.round(respectDelta),
        chaosStars: chaosStars ?? 0,
      },
    }),
    prisma.playerStats.upsert({
      where: { userId: session.user.id },
      update: {
        missionsPlayed: missionId ? { increment: 1 } : undefined,
        missionsPassed: missionId && missionPassed ? { increment: 1 } : undefined,
        missionsFailed: missionId && missionPassed === false ? { increment: 1 } : undefined,
        totalPlaytimeSec: { increment: Math.round(playtimeSecDelta) },
        npcsBumped: { increment: Math.round(npcsBumpedDelta) },
        distanceWalked: { increment: distanceWalkedDelta },
      },
      create: {
        userId: session.user.id,
        missionsPlayed: missionId ? 1 : 0,
        missionsPassed: missionId && missionPassed ? 1 : 0,
        missionsFailed: missionId && missionPassed === false ? 1 : 0,
        totalPlaytimeSec: Math.round(playtimeSecDelta),
        npcsBumped: Math.round(npcsBumpedDelta),
        distanceWalked: distanceWalkedDelta,
      },
    }),
    missionId
      ? prisma.missionProgress.upsert({
          where: { userId_missionId: { userId: session.user.id, missionId } },
          update: {
            completed: missionPassed ? true : undefined,
            bestTimeMs: bestTimeMs != null ? bestTimeMs : undefined,
            timesPlayed: { increment: 1 },
            lastPlayed: new Date(),
          },
          create: {
            userId: session.user.id,
            missionId,
            completed: Boolean(missionPassed),
            bestTimeMs,
            timesPlayed: 1,
            lastPlayed: new Date(),
          },
        })
      : Promise.resolve(null),
  ]);

  return NextResponse.json({ profile, stats });
}
