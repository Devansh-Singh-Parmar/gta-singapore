import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const ACHIEVEMENTS = [
  { id: "first_mission", name: "First Day on the Job", description: "Complete your first mission.", icon: "🎬" },
  { id: "all_missions", name: "Fine City Regular", description: "Complete every mission at least once.", icon: "🏙️" },
  { id: "speedrunner", name: "Speedrun Bonus", description: "Finish a mission with over half the timer left.", icon: "⚡" },
  { id: "soggy_commuter", name: "Soggy Commuter", description: "Finish a mission while it's raining.", icon: "☔" },
  { id: "kiasu_king", name: "Kiasu King", description: "Reach 2000 Kiasu Points.", icon: "👑" },
  { id: "auntie_magnet", name: "Auntie Magnet", description: "Max out Auntie Disapproval.", icon: "😤" },
  { id: "gum_smuggler", name: "Operation Bubble Gum", description: "Complete Uncle Lim's errand without getting spotted.", icon: "🍬" },
];

const COSMETICS = [
  { id: "cap_red", name: "Red Cap", slot: "hat", rarity: "common" },
  { id: "cap_gold", name: "Gold Cap", slot: "hat", rarity: "rare" },
  { id: "trail_sparkle", name: "Sparkle Trail", slot: "trail", rarity: "epic" },
  { id: "color_neon", name: "Neon Palette", slot: "color", rarity: "rare" },
];

async function main() {
  for (const a of ACHIEVEMENTS) {
    await prisma.achievement.upsert({ where: { id: a.id }, update: a, create: a });
  }
  for (const c of COSMETICS) {
    await prisma.cosmetic.upsert({ where: { id: c.id }, update: c, create: c });
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  await prisma.dailyChallenge.upsert({
    where: { date: today },
    update: {},
    create: { date: today, missionId: "lastTrain", modifier: "Double crowd density today." },
  });

  console.log(`Seeded ${ACHIEVEMENTS.length} achievements, ${COSMETICS.length} cosmetics, today's daily challenge.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
