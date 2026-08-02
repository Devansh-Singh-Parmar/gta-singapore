import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { cacheGet, cacheSet } from "@/lib/redis";

export async function GET(req: Request) {
  const missionId = new URL(req.url).searchParams.get("missionId") ?? "all";
  const cacheKey = `leaderboard:${missionId}`;

  const cached = await cacheGet<unknown[]>(cacheKey);
  if (cached) return NextResponse.json({ entries: cached, cached: true });

  const entries = await prisma.leaderboardEntry.findMany({
    where: missionId === "all" ? {} : { missionId },
    orderBy: { score: "desc" },
    take: 20,
    include: { user: { select: { name: true, id: true } } },
  });

  const shaped = entries.map((e) => ({
    userId: e.userId,
    name: e.user.name ?? "Anonymous",
    missionId: e.missionId,
    score: e.score,
    createdAt: e.createdAt,
  }));

  await cacheSet(cacheKey, shaped, 20);
  return NextResponse.json({ entries: shaped, cached: false });
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const missionId = typeof body?.missionId === "string" ? body.missionId : null;
  const score = Number(body?.score);
  if (!missionId || !Number.isFinite(score)) {
    return NextResponse.json({ error: "missionId and numeric score are required." }, { status: 400 });
  }

  const entry = await prisma.leaderboardEntry.create({
    data: { userId: session.user.id, missionId, score: Math.round(score) },
  });

  return NextResponse.json({ entry }, { status: 201 });
}
