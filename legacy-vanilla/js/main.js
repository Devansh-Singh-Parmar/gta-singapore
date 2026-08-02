import { input } from './input.js';
import { createHub, updateHub, drawHub, nearestDistrict, refreshPhaseCrowd, DISTRICTS, WORLD } from './hub.js';
import { clamp, sfx } from './utils.js';
import { fx } from './fx.js';
import {
  createClock, updateClock, createWeather, updateWeather,
  createEventSystem, updateEvents, hasActiveEvent, PHASE_INFO,
} from './world.js';
import { createLastTrainMission } from './missions/lastTrain.js';
import { createChopeWarsMission } from './missions/chopeWars.js';
import { createDurianExpressMission } from './missions/durianExpress.js';
import { createOrchardCrossingMission } from './missions/orchardCrossing.js';
import { createGumRunMission } from './missions/gumRun.js';

const MISSION_FACTORIES = {
  lastTrain: createLastTrainMission,
  chopeWars: createChopeWarsMission,
  durianExpress: createDurianExpressMission,
  orchardCrossing: createOrchardCrossingMission,
  gumRun: createGumRunMission,
};

const RADIO_LINES = [
  "947FM: traffic on the PIE is bad. It is always bad. This is not news.",
  "Weather update: 100% chance of humidity, as always.",
  "Breaking: local man successfully finds a hawker seat, nation rejoices.",
  "Reminder: the fine city loves you, but it will also fine you.",
  "Uncle calls in to complain about aircon in the office. Again.",
  "PSA: please give up your seat. Yes, you. We can see you.",
  "Now playing: the sound of an SMRT announcement nobody understands.",
  "Traffic police report zero jaywalkers today. We don't believe them either.",
  "Reminder: chope responsibly. A tissue packet is a binding legal contract.",
  "This just in: durian smell detected three MRT stations away.",
];

const el = {
  canvas: document.getElementById('game'),
  score: document.getElementById('score-value'),
  respect: document.getElementById('respect-value'),
  stars: document.getElementById('stars'),
  objTitle: document.getElementById('objective-title'),
  objText: document.getElementById('objective-text'),
  objectiveToast: document.getElementById('objective-toast'),
  objectiveToastText: document.getElementById('objective-toast-text'),
  comboBanner: document.getElementById('combo-banner'),
  popupLayer: document.getElementById('popup-layer'),
  radio: document.getElementById('radio-text'),
  missionCard: document.getElementById('mission-card'),
  missionCardTitle: document.getElementById('mission-card-title'),
  missionCardSub: document.getElementById('mission-card-sub'),
  dialogueScreen: document.getElementById('dialogue-screen'),
  dialoguePortrait: document.getElementById('dialogue-portrait'),
  dialogueName: document.getElementById('dialogue-name'),
  dialogueText: document.getElementById('dialogue-text'),
  result: document.getElementById('result-screen'),
  resultTitle: document.getElementById('result-title'),
  resultStats: document.getElementById('result-stats'),
  resultReward: document.getElementById('result-reward'),
  title: document.getElementById('title-screen'),
  phaseBadge: document.getElementById('phase-badge'),
  breaking: document.getElementById('breaking-news'),
};

const ctx = el.canvas.getContext('2d');

const game = {
  state: 'TITLE', // TITLE | HUB | DIALOGUE | INTRO | MISSION | RESULT
  score: 0,
  scoreDisplay: 0,
  respect: 0,
  respectDisplay: 0,
  chaos: 0,
  hub: createHub(),
  clock: createClock(),
  weather: createWeather(),
  events: createEventSystem(),
  mission: null,
  introTimer: 0,
  resultDelay: 0,
  pendingDistrict: null,
  radioIndex: 0,
  radioTimer: 0,
  breakingTimer: 0,
  objectiveToastTimer: 0,
  lastObjectiveHeadline: null,
  dialogueLines: null,
  dialogueIndex: 0,
  paused: false,
  t: 0,
};

refreshPhaseCrowd(game.hub, game.clock.phase);
el.radio.textContent = RADIO_LINES[0];

function announceEvent(text) {
  el.breaking.textContent = text;
  el.breaking.classList.remove('hidden');
  game.breakingTimer = 5;
  el.radio.textContent = text;
  game.radioTimer = 6;
}

function showObjectiveToast(text) {
  el.objectiveToastText.textContent = text;
  el.objectiveToast.classList.remove('hidden');
  el.objectiveToast.style.animation = 'none';
  void el.objectiveToast.offsetWidth; // restart the slide-in animation
  el.objectiveToast.style.animation = '';
  game.objectiveToastTimer = 2.6;
  sfx.jingle('blip');
}

function showCombo(text) {
  el.comboBanner.textContent = text;
  el.comboBanner.classList.remove('hidden');
  el.comboBanner.style.animation = 'none';
  void el.comboBanner.offsetWidth;
  el.comboBanner.style.animation = '';
  game.comboTimer = 1.0;
}

function spawnMoneyPopup(text) {
  const popup = document.createElement('div');
  popup.className = 'money-popup';
  popup.textContent = text;
  popup.style.left = `${20 + Math.random() * 20}px`;
  el.popupLayer.appendChild(popup);
  popup.addEventListener('animationend', () => popup.remove());
}

function bumpStat(el2) {
  el2.classList.remove('bump');
  void el2.offsetWidth;
  el2.classList.add('bump');
}

function beginDialogue(dialogue) {
  game.state = 'DIALOGUE';
  game.dialogueLines = dialogue.lines;
  game.dialogueIndex = 0;
  el.dialoguePortrait.textContent = dialogue.portrait || '\u{1F5E3}️';
  el.dialogueName.textContent = dialogue.name || '';
  el.dialogueText.textContent = dialogue.lines[0];
  el.dialogueScreen.classList.remove('hidden');
  sfx.beep(320, 0.05, 'triangle', 0.04);
}

function advanceDialogue() {
  game.dialogueIndex++;
  if (game.dialogueIndex < game.dialogueLines.length) {
    el.dialogueText.textContent = game.dialogueLines[game.dialogueIndex];
    sfx.beep(320, 0.05, 'triangle', 0.04);
  } else {
    el.dialogueScreen.classList.add('hidden');
    showMissionIntro();
  }
}

function startMission(districtId) {
  const factory = MISSION_FACTORIES[districtId];
  if (!factory) return;
  game.pendingDistrict = districtId;
  game.mission = factory();
  game.lastObjectiveHeadline = null;
  if (districtId === 'lastTrain' && hasActiveEvent(game.events, 'TRAIN_DELAY')) {
    game.mission.subtitle = 'service alert: "signal fault." the doors are not the only problem tonight.';
  }
  if (game.mission.dialogue) {
    beginDialogue(game.mission.dialogue);
  } else {
    showMissionIntro();
  }
}

function showMissionIntro() {
  game.state = 'INTRO';
  game.introTimer = 1.7;
  el.missionCardTitle.textContent = game.mission.title;
  el.missionCardSub.textContent = game.mission.subtitle;
  el.missionCard.classList.remove('hidden');
  sfx.jingle('start');
}

function endMissionToResult() {
  game.state = 'RESULT';
  const success = game.mission.status === 'success';
  el.resultTitle.textContent = success ? 'MISSION PASSED' : 'MISSION FAILED';
  el.resultTitle.style.color = success ? '#78ff96' : '#ff4b4b';
  el.resultStats.textContent = game.mission.resultLines().join('\n');
  el.result.classList.remove('hidden');

  if (success) {
    const raw = game.mission.reward;
    const reward = (typeof raw === 'object' && raw !== null) ? raw : { cash: raw || 0, respect: 10 };
    let cash = reward.cash || 0;
    const respect = reward.respect ?? 10;

    const hasTimer = typeof game.mission.time === 'number' && typeof game.mission.duration === 'number';
    const speedrun = hasTimer && game.mission.duration > 0 && (game.mission.time / game.mission.duration) > 0.5;
    if (speedrun) {
      cash = Math.round(cash * 1.3);
      showCombo('SPEEDRUN BONUS! \u{1F525}');
    }

    game.score += cash;
    game.respect += respect;
    game.hub.completed.add(game.pendingDistrict);
    game.chaos = clamp(game.chaos - 0.6, 0, 5);

    el.resultReward.textContent = `+$${cash}   RESPECT +${respect}`;
    spawnMoneyPopup(`+$${cash}`);
    bumpStat(el.score);
    bumpStat(el.respect);
    fx.flash('#78ff96', 0.18, 0.35);
    fx.shake(4, 0.2);
    fx.burst(480, 270, { count: 28, colors: ['#78ff96', '#ffd23f', '#ffffff'], speed: 220, life: 0.7 });
    sfx.jingle('success');
  } else {
    el.resultReward.textContent = '';
    game.chaos = clamp(game.chaos + 1, 0, 5);
    fx.flash('#ff3b3b', 0.2, 0.4);
    fx.shake(7, 0.3);
    sfx.jingle('fail');
  }
}

function backToHub() {
  game.state = 'HUB';
  el.result.classList.add('hidden');
  const d = DISTRICTS.find(x => x.id === game.pendingDistrict);
  if (d) {
    const ang = Math.random() * Math.PI * 2;
    game.hub.player.x = clamp(d.x + Math.cos(ang) * 70, 20, WORLD.w - 20);
    game.hub.player.y = clamp(d.y + Math.sin(ang) * 70, 20, WORLD.h - 20);
  }
  game.mission = null;
}

function updateHUD(dt) {
  game.scoreDisplay += (game.score - game.scoreDisplay) * Math.min(1, dt * 8);
  game.respectDisplay += (game.respect - game.respectDisplay) * Math.min(1, dt * 8);
  el.score.textContent = String(Math.round(game.scoreDisplay));
  el.respect.textContent = `RESPECT +${Math.round(game.respectDisplay)}`;

  const filled = Math.round(game.chaos);
  el.stars.innerHTML = Array.from({ length: 5 }, (_, i) => `<span class="${i < filled ? '' : 'off'}">★</span>`).join('');

  game.radioTimer -= dt;
  if (game.radioTimer <= 0) {
    game.radioTimer = 6;
    game.radioIndex = (game.radioIndex + 1) % RADIO_LINES.length;
    el.radio.textContent = RADIO_LINES[game.radioIndex];
  }

  if (game.breakingTimer > 0) {
    game.breakingTimer -= dt;
    if (game.breakingTimer <= 0) el.breaking.classList.add('hidden');
  }
  if (game.objectiveToastTimer > 0) {
    game.objectiveToastTimer -= dt;
    if (game.objectiveToastTimer <= 0) el.objectiveToast.classList.add('hidden');
  }
  if (game.comboTimer > 0) {
    game.comboTimer -= dt;
    if (game.comboTimer <= 0) el.comboBanner.classList.add('hidden');
  }

  const info = PHASE_INFO[game.clock.phase];
  el.phaseBadge.textContent = `${info.icon} ${info.label}${game.weather.raining ? ' · \u{1F327} RAIN' : ''}`;

  if (game.state === 'HUB') {
    const near = nearestDistrict(game.hub);
    if (near && !game.hub.completed.has(near.id)) {
      el.objTitle.textContent = near.missionTitle;
      el.objText.textContent = 'Press SPACE to start';
    } else if (near) {
      el.objTitle.textContent = near.missionTitle;
      el.objText.textContent = 'Completed — press SPACE to run it again';
    } else {
      el.objTitle.textContent = '';
      el.objText.textContent = 'Explore Fine City. Find the glowing markers.';
    }
  } else if (game.state === 'MISSION' && game.mission) {
    el.objTitle.textContent = game.mission.title;
    el.objText.textContent = game.mission.objectiveText || '';
  } else if (game.state !== 'MISSION') {
    el.objTitle.textContent = '';
    el.objText.textContent = '';
  }
}

function tick(dt) {
  game.t += dt;
  fx.update(dt);

  if (input.justPressed('Escape') && (game.state === 'HUB' || game.state === 'MISSION')) {
    game.paused = !game.paused;
  }

  if (!game.paused) {
    const newPhase = updateClock(game.clock, dt);
    if (newPhase) {
      refreshPhaseCrowd(game.hub, newPhase);
      announceEvent(`${PHASE_INFO[newPhase].icon} ${PHASE_INFO[newPhase].label} begins.`);
    }
    const weatherMsg = updateWeather(game.weather, dt);
    if (weatherMsg) announceEvent(weatherMsg);
    updateEvents(game.events, dt, game.hub, announceEvent);

    if (game.state === 'TITLE') {
      if (input.justPressed(' ', 'Enter')) {
        game.state = 'HUB';
        el.title.classList.add('hidden');
        sfx.jingle('start');
      }
    } else if (game.state === 'HUB') {
      const axis = input.axis();
      updateHub(game.hub, dt, axis, { clock: game.clock, weather: game.weather, events: game.events, chaos: game.chaos });
      game.chaos = clamp(game.chaos - dt * 0.05, 0, 5);
      const near = nearestDistrict(game.hub);
      if (near && input.justPressed(' ')) {
        startMission(near.id);
      }
    } else if (game.state === 'DIALOGUE') {
      if (input.justPressed(' ', 'Enter')) {
        advanceDialogue();
      }
    } else if (game.state === 'INTRO') {
      game.introTimer -= dt;
      if (game.introTimer <= 0) {
        el.missionCard.classList.add('hidden');
        game.state = 'MISSION';
      }
    } else if (game.state === 'MISSION') {
      const axis = input.axis();
      game.mission.update(dt, axis);
      if (input.justPressed(' ') && game.mission.handleAction) {
        game.mission.handleAction();
      }

      const headline = game.mission.objectiveHeadline || game.mission.title;
      if (headline !== game.lastObjectiveHeadline) {
        if (game.lastObjectiveHeadline !== null) showObjectiveToast(headline);
        game.lastObjectiveHeadline = headline;
      }

      if (game.mission.status !== 'playing') {
        game.resultDelay -= dt;
        if (game.resultDelay <= 0) {
          endMissionToResult();
        }
      } else {
        game.resultDelay = 0.6;
      }
    } else if (game.state === 'RESULT') {
      if (input.justPressed(' ', 'Enter')) {
        backToHub();
      }
    }
  }
}

function render() {
  ctx.clearRect(0, 0, el.canvas.width, el.canvas.height);
  if (game.state === 'HUB' || game.state === 'DIALOGUE' || game.state === 'INTRO' || (game.state === 'RESULT' && !game.mission)) {
    drawHub(ctx, game.hub, game.t, { clock: game.clock, weather: game.weather, events: game.events });
  } else if (game.state === 'MISSION' || (game.state === 'INTRO') || (game.state === 'RESULT' && game.mission)) {
    if (game.mission) {
      const shake = fx.getShakeOffset();
      ctx.save();
      ctx.translate(shake.x, shake.y);
      game.mission.draw(ctx);
      fx.draw(ctx);
      ctx.restore();
    }
  } else {
    ctx.fillStyle = '#0a0c10';
    ctx.fillRect(0, 0, el.canvas.width, el.canvas.height);
  }

  if (game.paused) {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, 0, el.canvas.width, el.canvas.height);
    ctx.fillStyle = '#fff';
    ctx.font = '900 36px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', el.canvas.width / 2, el.canvas.height / 2);
    ctx.font = '13px Arial';
    ctx.fillText('press ESC to resume', el.canvas.width / 2, el.canvas.height / 2 + 30);
    ctx.restore();
  }

  fx.drawFlash(ctx, el.canvas.width, el.canvas.height);
}

let lastTime = performance.now();
function frame(now) {
  if (typeof now !== 'number') now = performance.now();
  let dt = (now - lastTime) / 1000;
  lastTime = now;
  dt = Math.min(dt, 1 / 20);
  tick(dt);
  render();
  updateHUD(dt);
  input.clearFrame();
  schedule();
}

function schedule() {
  if (document.hidden) setTimeout(frame, 16);
  else requestAnimationFrame(frame);
}

schedule();
