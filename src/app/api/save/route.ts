import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const slot = Number(new URL(req.url).searchParams.get("slot") ?? 0);
  const save = await prisma.saveGame.findUnique({
    where: { userId_slot: { userId: session.user.id, slot } },
  });
  return NextResponse.json({ save: save?.data ?? null, updatedAt: save?.updatedAt ?? null });
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid save payload." }, { status: 400 });
  }
  const slot = Number(body.slot ?? 0);
  const data = body.data ?? {};

  const save = await prisma.saveGame.upsert({
    where: { userId_slot: { userId: session.user.id, slot } },
    update: { data },
    create: { userId: session.user.id, slot, data },
  });

  return NextResponse.json({ save: save.data, updatedAt: save.updatedAt });
}
