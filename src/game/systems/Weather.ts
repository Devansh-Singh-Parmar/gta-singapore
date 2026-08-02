import { rand } from "@/game/core/types";

export interface RainDrop {
  x: number;
  y: number;
  len: number;
  speed: number;
}

export interface Weather {
  raining: boolean;
  intensity: number;
  timer: number;
  drops: RainDrop[];
}

function makeDrops(worldW: number, worldH: number, count = 160): RainDrop[] {
  const drops: RainDrop[] = [];
  for (let i = 0; i < count; i++) {
    drops.push({ x: rand(0, worldW), y: rand(0, worldH), len: rand(8, 18), speed: rand(500, 800) });
  }
  return drops;
}

export function createWeather(worldW: number, worldH: number): Weather {
  return { raining: false, intensity: 0, timer: rand(35, 60), drops: makeDrops(worldW, worldH) };
}

/** Returns an announcement string on a rain state change, else null. */
export function updateWeather(weather: Weather, dt: number, worldW: number, worldH: number): string | null {
  weather.timer -= dt;
  let announcement: string | null = null;
  if (weather.timer <= 0) {
    weather.raining = !weather.raining;
    weather.timer = weather.raining ? rand(20, 34) : rand(55, 95);
    announcement = weather.raining
      ? "Rain incoming. Umbrellas deploy citywide in under four seconds."
      : "Rain has stopped. Everyone pretends they were not affected.";
  }
  const target = weather.raining ? 1 : 0;
  weather.intensity += (target - weather.intensity) * Math.min(1, dt * 0.6);
  if (weather.intensity > 0.01) {
    for (const d of weather.drops) {
      d.y += d.speed * dt;
      d.x -= 30 * dt;
      if (d.y > worldH) { d.y = -20; d.x = rand(0, worldW); }
    }
  }
  return announcement;
}
