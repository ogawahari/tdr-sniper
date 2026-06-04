/* ===== たまっち - シンプルな育成ゲーム ===== */
(() => {
  'use strict';

  const SAVE_KEY = 'tamacchi_save_v1';

  // ステータスは 0-100。時間経過で減っていく。
  // tick は 1 ゲーム分。リアル時間でも経過する（離席中も進む）。
  const TICK_MS = 4000;        // 4秒ごとに 1 tick
  const MS_PER_AGE = 1000 * 60 * 4; // 4分で 1歳

  // 進化ステージ（年齢としつけ度で決まる）
  const STAGES = {
    egg:   { name: 'たまご',   emoji: '🥚' },
    baby:  { name: 'あかちゃん', emoji: '🐣' },
    child: { name: 'こども',   emoji: '🐥' },
    teen:  { name: 'わかもの', emoji: '🐤' },
    good:  { name: 'おとな(よいこ)', emoji: '🐔' },
    bad:   { name: 'おとな(やんちゃ)', emoji: '🦃' },
    angel: { name: 'てんし',   emoji: '👼' },
  };

  const el = (id) => document.getElementById(id);
  const dom = {
    pet: el('pet'), poop: el('poop'), zzz: el('zzz'), emote: el('emote'),
    message: el('message'), stage: el('stage'), sky: el('sky'),
    name: el('petName'), age: el('petAge'), stageLbl: el('petStage'),
    bars: {
      hunger: el('barHunger'), happy: el('barHappy'),
      energy: el('barEnergy'), clean: el('barClean'),
    },
  };

  let state;

  function defaultState() {
    return {
      born: Date.now(),
      lastTick: Date.now(),
      stage: 'egg',
      hunger: 70, happy: 70, energy: 90, clean: 100,
      discipline: 0,       // しつけ度（あそぶ/しかるで上下）
      careMistakes: 0,     // 放置回数（進化分岐に影響）
      poops: 0,
      sleeping: false,
      sick: false,
      dead: false,
      hatched: false,
    };
  }

  function load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      state = raw ? JSON.parse(raw) : defaultState();
    } catch (e) {
      state = defaultState();
    }
  }

  function save() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) {}
  }

  const clamp = (v) => Math.max(0, Math.min(100, v));

  function ageInYears() {
    return Math.floor((Date.now() - state.born) / MS_PER_AGE);
  }

  /* ===== 時間経過の処理 ===== */
  function applyDecay() {
    const now = Date.now();
    let elapsed = now - state.lastTick;
    if (elapsed < TICK_MS) return;

    let ticks = Math.floor(elapsed / TICK_MS);
    state.lastTick = now - (elapsed % TICK_MS);

    // 離席が長すぎる場合は上限を設ける（最大半日相当）
    ticks = Math.min(ticks, 60 * 60 * 12 / (TICK_MS / 1000));

    if (state.dead || !state.hatched) {
      maybeHatch();
      return;
    }

    for (let i = 0; i < ticks; i++) {
      if (state.sleeping) {
        // 寝ている間はげんきが回復、ほかはゆっくり減る
        state.energy = clamp(state.energy + 2.5);
        state.hunger = clamp(state.hunger - 0.4);
        if (state.energy >= 100) wakeUp(true);
      } else {
        state.hunger = clamp(state.hunger - 0.9);
        state.happy  = clamp(state.happy  - 0.7);
        state.energy = clamp(state.energy - 0.5);
      }

      // うんち発生
      if (!state.sleeping && Math.random() < 0.04 && state.poops < 2) {
        state.poops++;
      }
      // うんち放置できれいさが下がる
      if (state.poops > 0) state.clean = clamp(state.clean - 1.1 * state.poops);

      // 放置によるケアミス判定
      if (state.hunger <= 0 || state.happy <= 0) state.careMistakes += 0.04;

      // 病気判定：きたない・空腹・うんち放置が続くと病気に
      if (!state.sick && !state.sleeping) {
        const risk =
          (state.hunger < 12 ? 0.02 : 0) +
          (state.clean  < 18 ? 0.02 : 0) +
          (state.poops >= 2  ? 0.02 : 0);
        if (Math.random() < risk) {
          state.sick = true;
          state.careMistakes += 1;
        }
      }
      // 病気を放置するとげんきが激減 → 死亡
      if (state.sick) {
        state.energy = clamp(state.energy - 1.2);
        state.happy  = clamp(state.happy - 1.0);
      }

      // 死亡判定
      if (state.energy <= 0 && (state.sick || state.hunger <= 0)) {
        die();
        break;
      }
    }

    evolve();
  }

  function maybeHatch() {
    // たまごは born から少し経つと自然に孵化準備（タップでも孵る）
    if (!state.hatched && Date.now() - state.born > 1000 * 8) {
      // ここでは自動孵化はせず、メッセージだけ更新
    }
  }

  /* ===== 進化 ===== */
  function evolve() {
    if (!state.hatched || state.dead) return;
    const age = ageInYears();
    const prev = state.stage;

    if (age >= 1 && state.stage === 'baby') state.stage = 'child';
    else if (age >= 2 && state.stage === 'child') state.stage = 'teen';
    else if (age >= 4 && state.stage === 'teen') {
      // しつけ度・ケアミスで大人の姿が分岐
      if (state.careMistakes >= 4) state.stage = 'bad';
      else if (state.discipline >= 60) state.stage = 'good';
      else state.stage = Math.random() < 0.5 ? 'good' : 'bad';
    }

    if (prev !== state.stage) {
      flashEmote('✨');
      setMessage(`${STAGES[state.stage].name} に せいちょうした！`);
    }
  }

  function die() {
    state.dead = true;
    state.sleeping = false;
    state.stage = 'angel';
    setMessage('おやすみなさい… おせわありがとう 🌈 （リセットでもう一度）');
  }

  /* ===== 描画 ===== */
  function render() {
    // バー
    setBar('hunger', state.hunger);
    setBar('happy', state.happy);
    setBar('energy', state.energy);
    setBar('clean', state.clean);

    // 情報
    dom.age.textContent = state.hatched ? `${ageInYears()}さい` : '';
    dom.stageLbl.textContent = STAGES[state.stage].name;
    dom.name.textContent = state.dead ? 'おわかれ' : 'たまっち';

    // ペット見た目
    const pet = dom.pet;
    pet.className = 'pet';
    if (state.dead) {
      pet.textContent = '👼';
      pet.classList.add('dead');
    } else if (!state.hatched) {
      pet.textContent = wobbleEgg();
    } else {
      pet.textContent = STAGES[state.stage].emoji;
      if (state.sleeping) pet.classList.add('sleeping');
      else if (state.sick) pet.classList.add('sick');
    }

    // うんち
    dom.poop.classList.toggle('show', state.poops > 0 && !state.dead);
    dom.poop.textContent = state.poops >= 2 ? '💩💩' : '💩';

    // 睡眠
    dom.zzz.classList.toggle('show', state.sleeping && !state.dead);

    // 病気アイコン
    if (state.sick && !state.dead) {
      dom.stageLbl.textContent = 'びょうき…';
    }

    // 夜空
    const hour = new Date().getHours();
    const night = hour >= 20 || hour < 6 || state.sleeping;
    dom.sky.className = 'sky ' + (night ? 'night' : 'day');

    updateButtons();
  }

  function wobbleEgg() {
    // たまごが時々ゆれてヒビ表示
    return Date.now() - state.born > 6000 ? '🥚' : '🥚';
  }

  function setBar(key, val) {
    const b = dom.bars[key];
    b.style.width = val + '%';
    b.classList.toggle('low', val < 20);
  }

  function setMessage(msg) { dom.message.textContent = msg; }

  function flashEmote(emoji) {
    dom.emote.textContent = emoji;
    dom.emote.classList.remove('show');
    void dom.emote.offsetWidth; // reflow
    dom.emote.classList.add('show');
  }

  function spawnHearts(n = 3) {
    const rect = dom.stage.getBoundingClientRect();
    for (let i = 0; i < n; i++) {
      const h = document.createElement('div');
      h.className = 'heart';
      h.textContent = ['❤️','💛','💚','💙','💕'][Math.floor(Math.random()*5)];
      h.style.left = (30 + Math.random() * 40) + '%';
      h.style.bottom = '50px';
      h.style.animationDelay = (i * 0.12) + 's';
      dom.stage.appendChild(h);
      setTimeout(() => h.remove(), 1300);
    }
  }

  function petReact(cls) {
    dom.pet.classList.remove('happy');
    void dom.pet.offsetWidth;
    dom.pet.classList.add(cls);
  }

  /* ===== アクション ===== */
  const actions = {
    hatch() {
      state.hatched = true;
      state.stage = 'baby';
      state.born = Date.now();
      flashEmote('🐣');
      setMessage('たまごが かえった！ あかちゃん だ！');
    },

    feed() {
      if (guard()) return;
      if (state.sleeping) return setMessage('スヤスヤ… いまは ねているよ');
      if (state.hunger >= 98) { flashEmote('😣'); return setMessage('もう おなか いっぱい！'); }
      state.hunger = clamp(state.hunger + 25);
      state.happy = clamp(state.happy + 3);
      // 食べると時々うんち増える
      if (Math.random() < 0.5 && state.poops < 2) state.poops++;
      flashEmote('🍚');
      petReact('happy');
      setMessage('もぐもぐ… おいしいね！');
    },

    play() {
      if (guard()) return;
      if (state.sleeping) return setMessage('スヤスヤ… おこさないで');
      if (state.energy < 12) { flashEmote('😵'); return setMessage('つかれて あそべないよ… ねかせてあげて'); }
      state.happy = clamp(state.happy + 22);
      state.energy = clamp(state.energy - 12);
      state.hunger = clamp(state.hunger - 5);
      state.discipline = clamp(state.discipline + 4);
      flashEmote('🎾');
      petReact('happy');
      spawnHearts(4);
      setMessage('わーい！ たのしいね！');
    },

    clean() {
      if (guard()) return;
      if (state.poops <= 0 && state.clean >= 95) {
        flashEmote('✨'); return setMessage('もう ピカピカ だよ！');
      }
      state.poops = 0;
      state.clean = clamp(state.clean + 60);
      flashEmote('🛁');
      spawnHearts(2);
      setMessage('ゴシゴシ… きれいに なった！');
    },

    sleep() {
      if (guard()) return;
      if (state.sleeping) { wakeUp(false); return; }
      state.sleeping = true;
      flashEmote('😴');
      setMessage('おやすみzzz…（もういちど おすと おきる）');
    },

    heal() {
      if (guard()) return;
      if (!state.sick) { flashEmote('😊'); return setMessage('げんき だよ！ くすりは いらないよ'); }
      state.sick = false;
      state.energy = clamp(state.energy + 20);
      state.happy = clamp(state.happy + 10);
      flashEmote('💊');
      spawnHearts(3);
      setMessage('びょうきが なおった！ ありがとう！');
    },

    reset() {
      if (!confirm('さいしょから やりなおしますか？\n（いまの たまっちと おわかれします）')) return;
      state = defaultState();
      save();
      setMessage('あたらしい たまごが やってきた！ タップしてね');
      flashEmote('🥚');
    },
  };

  function wakeUp(auto) {
    state.sleeping = false;
    flashEmote('☀️');
    setMessage(auto ? 'ぐっすり ねて げんき まんたん！' : 'おはよう！');
  }

  function guard() {
    if (state.dead) {
      setMessage('… 🔄リセット で あたらしい こを むかえよう');
      return true;
    }
    if (!state.hatched) {
      actions.hatch();
      return true;
    }
    return false;
  }

  function updateButtons() {
    const disabled = state.dead;
    document.querySelectorAll('.btn').forEach((b) => {
      const a = b.dataset.action;
      b.disabled = disabled && a !== 'reset';
    });
  }

  /* ===== 自動メッセージ（状態に応じたつぶやき）===== */
  function ambientMessage() {
    if (state.dead || !state.hatched || state.sleeping) return;
    const msgs = [];
    if (state.sick) msgs.push('うぅ…ぐあいが わるいよ💊');
    if (state.hunger < 20) msgs.push('おなか すいた…🍚');
    if (state.happy < 20) msgs.push('たいくつ だよ…🎾');
    if (state.energy < 20) msgs.push('ねむい…😴');
    if (state.clean < 25 || state.poops >= 2) msgs.push('くさい… そうじして🛁');
    if (msgs.length === 0) {
      const happy = ['ごきげん！', 'るんるん♪', 'なかよし だね', 'いいこ いいこ'];
      if (state.happy > 70) setMessage(happy[Math.floor(Math.random()*happy.length)]);
      return;
    }
    setMessage(msgs[Math.floor(Math.random() * msgs.length)]);
  }

  /* ===== メインループ ===== */
  function loop() {
    applyDecay();
    render();
    save();
  }

  function init() {
    load();

    // 起動メッセージ
    if (state.dead) {
      setMessage('… おわかれ済み。🔄リセット で あたらしい こを');
    } else if (!state.hatched) {
      setMessage('タップして たまごを かえそう！');
    } else {
      setMessage('おかえり！ たまっちが まってたよ');
    }

    // ボタン
    document.querySelectorAll('.btn').forEach((b) => {
      b.addEventListener('click', () => {
        const a = b.dataset.action;
        if (actions[a]) { actions[a](); render(); save(); }
      });
    });

    // ペットをタップでなでる / 孵化
    dom.pet.addEventListener('click', () => {
      if (!state.hatched) { actions.hatch(); }
      else if (!state.dead && !state.sleeping) {
        state.happy = clamp(state.happy + 4);
        spawnHearts(2);
        flashEmote('💕');
        setMessage('なでなで… うれしい！');
      }
      render(); save();
    });

    loop();
    setInterval(loop, TICK_MS);
    // つぶやきは少しゆっくり
    setInterval(ambientMessage, TICK_MS * 3);

    // タブに戻ったとき即時更新
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) loop();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
