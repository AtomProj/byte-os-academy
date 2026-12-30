// Единое реактивное ядро (Виртуальная ОС ByteOS)
// Хранит общее состояние, которое разделяют все 10 приложений ОС:
// прогресс миссий, БД (users/matches), Redis TTL, CORS, Docker, MCP и связь с реальным Go-бэкендом .exe!

import { MISSIONS, getRank } from '../data/missions.js';
import { sound } from './sound.js';

const STORAGE_KEY = 'byteos_winlab_state_v1';

class OSKernelState {
  constructor() {
    this.listeners = new Set();

    // Режим выполнения: true, если запущено через нативный Windows .exe (Go embedded server)
    this.nativeBackendOnline = false;
    this.nativePort = null;

    // Прогресс игрока
    this.xp = 0;
    this.completedMissions = new Set();
    this.missionFlags = {}; // промежуточные флаги для составных миссий

    // Общая «мини-база данных» (используется и в HTTP, и в Браузере, и в PostgreSQL, и в Терминале!)
    this.db = {
      users: [
        { id: 42, name: 'Alex', email: 'alex@neuromorphia.ru', role: 'Моторный', xp: 100, energy: 50 },
        { id: 43, name: 'Mira', email: 'mira@neuromorphia.ru', role: 'Глиальный', xp: 40, energy: 35 },
      ],
      matches: [
        { id: 101, game: 'Synapse Wars', map: 'Извилины Коры', winner_id: 42, xp_delta: 35 },
        { id: 102, game: 'NeuroMorph', map: 'Синапс-Арена', winner_id: 42, xp_delta: 45 },
        { id: 103, game: 'Synapse Wars', map: 'Порталы A⇄B', winner_id: 43, xp_delta: 40 },
      ],
    };

    // Общие настройки сервера для симуляций
    this.serverConfig = {
      corsAllowed5173: false,
      adminKey: 'sunai-secret',
    };

    // Состояние Docker-порта
    this.dockerRunning = false;

    // Подключённые MCP-серверы
    this.mcpServers = {
      postgres: true,
      github: true,
      gdrive: true,
      music: false,
    };

    // Живая телеметрия системной шины (для таскбара)
    this.metrics = {
      packetsSent: 0,
      cpuLoad: 12,
      ramUsedMb: 418,
    };

    this._loadProgress();
    this._probeNativeBackend();
  }

  async _probeNativeBackend() {
    try {
      const isNativeHint =
        (window.location.protocol === 'http:' || window.location.protocol === 'https:') &&
        new URLSearchParams(window.location.search).get('native') === '1';
      if (!isNativeHint) return;
      const resp = await fetch('/api/ping', { cache: 'no-store' });
      if (resp.ok) {
        const data = await resp.json();
        if (data && data.engine === 'byteos-go-native') {
          this.nativeBackendOnline = true;
          this.nativePort = window.location.port || '80';
          this.emit('native-ready');
        }
      }
    } catch {
      // Автономный режим — всё работает точно так же!
    }
  }

  _loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (typeof parsed.xp === 'number') this.xp = parsed.xp;
      if (Array.isArray(parsed.completed)) {
        this.completedMissions = new Set(parsed.completed);
      }
    } catch {}
  }

  _saveProgress() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          xp: this.xp,
          completed: Array.from(this.completedMissions),
        })
      );
    } catch {}
  }

  resetProgress() {
    this.xp = 0;
    this.completedMissions.clear();
    this.missionFlags = {};
    this._saveProgress();
    this.emit('mission-update');
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit(topic, payload = null) {
    for (const fn of this.listeners) {
      try {
        fn(topic, payload);
      } catch (e) {
        console.error('[OSKernel listener error]', e);
      }
    }
  }

  bumpPacket(cpuBoost = 8) {
    this.metrics.packetsSent += 1;
    this.metrics.cpuLoad = Math.min(94, Math.max(12, this.metrics.cpuLoad + cpuBoost));
    this.emit('metrics');
    setTimeout(() => {
      this.metrics.cpuLoad = Math.max(11, this.metrics.cpuLoad - cpuBoost);
      this.emit('metrics');
    }, 900);
  }

  setMissionFlag(flagName) {
    this.missionFlags[flagName] = true;
    // Проверяем составные миссии автоматически (14 миссий v2.0)
    if (this.missionFlags.bitFlipped && this.missionFlags.ramWiped) {
      this.completeMission('m1_bit_ram');
    }
    if (this.missionFlags.netDnsOk && this.missionFlags.netTlsChecked) {
      this.completeMission('m_net_dns_tls');
    }
    if (this.missionFlags.got401 && this.missionFlags.got403) {
      this.completeMission('m2_http_xray');
    }
    if (this.missionFlags.corsBlocked && this.missionFlags.corsFixed) {
      this.completeMission('m3_cors_leak');
    }
    if (this.missionFlags.fkRenamed && this.missionFlags.txTested) {
      this.completeMission('m4_postgres_tx');
    }
    if (this.missionFlags.jwtTampered && this.missionFlags.sqliBlocked) {
      this.completeMission('m6_security_jwt');
    }
    if (this.missionFlags.wsRaceRan && this.missionFlags.redisChatSent) {
      this.completeMission('m7_ws_redis');
    }
    if (this.missionFlags.chainSigned && this.missionFlags.chainTampered) {
      this.completeMission('m_crypto_chain');
    }
    if (this.missionFlags.gitEnvBlocked && this.missionFlags.gitCiRan) {
      this.completeMission('m_git_cicd');
    }
    if (this.missionFlags.dockerStarted && this.missionFlags.firewallTested) {
      this.completeMission('m9_docker_caddy');
    }
    if (this.missionFlags.vpsStepsDone && this.missionFlags.rfChecklistDone) {
      this.completeMission('m_linux_vps');
    }
  }

  completeMission(missionId) {
    if (this.completedMissions.has(missionId)) return false;
    const mission = MISSIONS.find((m) => m.id === missionId);
    if (!mission) return false;
    this.completedMissions.add(missionId);
    this.xp += mission.xp;
    this._saveProgress();
    sound.missionComplete();
    this.emit('mission-completed', mission);
    this.emit('mission-update');
    return true;
  }

  getRank() {
    return getRank(this.xp);
  }

  getNextMission() {
    return MISSIONS.find((m) => !this.completedMissions.has(m.id)) || null;
  }

  getUserById(id) {
    return this.db.users.find((u) => u.id === id) || null;
  }

  getUserByName(name) {
    return this.db.users.find((u) => u.name.toLowerCase() === String(name).toLowerCase()) || null;
  }
}

export const osState = new OSKernelState();
