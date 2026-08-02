import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

export async function GET() {
  const session = await auth();
  const today = startOfToday();

  const challenge = await prisma.dailyChallenge.upsert({
    where: { date: today },
    update: {},
    create: { date: today, missionId: "lastTrain", modifier: "Double crowd density today." },
  });

  if (!session?.user) {
    return NextResponse.json({ challenge, progress: null });
  }

  const progress = await prisma.dailyChallengeProgress.findUnique({
    where: { userId_challengeId: { userId: session.user.id, challengeId: challenge.id } },
  });

  return NextResponse.json({ challenge, progress });
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const today = startOfToday();
  const challenge = await prisma.dailyChallenge.findUnique({ where: { date: today } });
  if (!challenge) return NextResponse.json({ error: "No challenge today." }, { status: 404 });

  const body = await req.json().catch(() => null);
  const score = Number(body?.score);

  const progress = await prisma.dailyChallengeProgress.upsert({
    where: { userId_challengeId: { userId: session.user.id, challengeId: challenge.id } },
    update: { completed: true, score: Number.isFinite(score) ? score : undefined, completedAt: new Date() },
    create: {
      userId: session.user.id,
      challengeId: challenge.id,
      completed: true,
      score: Number.isFinite(score) ? score : null,
      completedAt: new Date(),
    },
  });

  return NextResponse.json({ progress });
}
