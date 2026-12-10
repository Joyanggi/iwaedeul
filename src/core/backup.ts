import type {
  DietDay,
  DietPlan,
  Exercise,
  ExerciseSetting,
  RoutineTemplate,
  Session,
  SettingRow,
} from "./types";
import { validateRoutine } from "./validateRoutine";
import { upgradeLegacyData } from "./legacyData";
import { isSecretSettingKey, LEGACY_GIST_SETTINGS } from "./secrets";

/**
 * JSON 백업/복원 (DESIGN.md §5.5 · §6).
 * "JSON 내보내기는 Dexie 전체 덤프 + 스키마 버전 필드"
 * "가져오기: JSON 복원 (병합 아닌 전체 교체, 확인 2단계)"
 */

/**
 * 백업 파일 스키마 버전.
 * v2: exerciseNotes 추가 (T4). 구버전 앱은 parseBackup에서 "더 새로운 스키마"로 거부한다.
 *
 * T9(무게 단위)는 **버전을 올리지 않았다.** 같은 테이블·같은 행에 필드를 더한 것이고,
 * 복원은 행을 통째로 put하므로 모르는 필드도 그대로 실려간다 — 즉 v2 앱이 T9 파일을
 * 복원해도 무게 단위가 유실되지 않는다. 버전을 올리면 그 앱이 파일을 **거부**해
 * 오히려 복원이 막힌다.
 *
 * 원칙: **파괴적 변경만 상향한다.** 필드 추가는 하위 호환이고, 새 테이블은 아니다.
 *
 * v3: 식단 (D1). dietDays·dietPlans는 **구버전 앱이 이해하지 못하는 새 테이블**이므로
 * 상향이 맞다 — v2 앱이 이 파일을 복원하면 식단 기록이 조용히 사라진다.
 * 거부시켜서 "앱을 업데이트하세요"로 안내하는 편이 낫다.
 */
export const SCHEMA_VERSION = 3;
export const APP_ID = "workout-tracker";

export interface BackupFile {
  app: string;
  schemaVersion: number;
  exportedAt: string;
  routines: RoutineTemplate[];
  exercises: Exercise[];
  sessions: Session[];
  settings: SettingRow[];
  /** v2+. 구버전 백업에는 없으므로 optional (복원 시 [] 취급) */
  exerciseNotes?: ExerciseSetting[];
  /** v3+ 식단 (D1) */
  dietPlans?: DietPlan[];
  dietDays?: DietDay[];
}

/**
 * 구형 백업 보정 (R1).
 *
 * `fallbackDays[].recordDayId`는 마일스톤 2에서 시드에 추가됐는데 루틴 version을
 * 올리지 않아, 그 이전 설치본이 만든 백업에는 이 필드가 없다. 그대로 두면
 * `validateRoutine`이 거부해서 **복원 자체가 막힌다** — 백업은 됐는데 복원이 안 되는
 * 상태이므로 기기를 바꾸는 순간에야 알게 된다.
 *
 * 보정 범위를 좁게 잡는다: **옛 번들 루틴 id이고, fallback id가 대응표에 있을 때만** 값을 채운다.
 * 검증을 완화하지 않는다 — 그 검증이 이 결함을 잡아낸 장치다.
 * 마이그레이션 shim은 이런 파싱 경계에 두는 것이 맞다.
 * 번들 루틴은 v2.7에서 지웠다 — 루틴 내용 대신 id 대응표만 남긴다(PLAN v2.7 3.7).
 */
const LEGACY_BUNDLED_ROUTINE_ID = "physique-v2.4";
const LEGACY_FALLBACK_RECORD_DAY = new Map([["fallback-push", "d1"], ["fallback-pull", "d2"]]);

function repairLegacyRoutine(routine: RoutineTemplate): RoutineTemplate {
  if (routine?.id !== LEGACY_BUNDLED_ROUTINE_ID) return routine;
  if (!Array.isArray(routine.fallbackDays)) return routine;
  if (routine.fallbackDays.every((d) => Boolean(d.recordDayId))) return routine;

  return {
    ...routine,
    fallbackDays: routine.fallbackDays.map((day) => {
      if (day.recordDayId) return day;
      const recordDayId = LEGACY_FALLBACK_RECORD_DAY.get(day.id);
      return recordDayId ? { ...day, recordDayId } : day;
    }),
  };
}

/**
 * settings에서 비밀 키를 걸러낸다.
 *
 * db.setSetting이 이미 비밀 키를 거부하지만, **내보내기 쪽에서도 한 번 더 막는다.**
 * 백업 파일은 공유 시트로 나가므로, 과거 버전이 남긴 데이터나
 * 수동 조작으로 들어온 값이 있어도 유출되지 않아야 한다.
 */
export function stripSecrets(rows: SettingRow[]): SettingRow[] {
  return rows.filter((r) => !isSecretSettingKey(r.key));
}

/**
 * "내용이 같은가" 판정용 지문 원본 (Y4).
 *
 * 백업 파일 전체를 해시하면 **영원히 달라진다** — `exportedAt`이 매 호출마다 바뀌고,
 * `settings`에는 업로드마다 갱신되는 동기화 부기 키(`lastBackupAt`·`gistId`·`lastBackupHash`)가
 * 들어 있다. 그것들을 빼야 "사용자 데이터가 바뀌었는가"를 물을 수 있다.
 *
 * `stripSecrets`와 같은 자리에 두는 이유: 둘 다 "백업 본문에서 무엇을 빼는가"의 규칙이고,
 * 새 부기 키가 생겼을 때 고칠 곳이 한 군데여야 한다.
 *
 * 정렬까지 하는 이유: Dexie가 기본키 순서로 주지만, 순서가 흔들리면 내용이 같아도 지문이
 * 달라져 **불필요한 업로드**가 생긴다. (반대 방향 — 내용이 달라도 같아 보이는 것 — 만
 * 위험하므로 순서 흔들림은 안전한 실패지만, 굳이 남길 이유가 없다)
 */
// 'nativeImport': 앱이 가져오기 뒤 남기는 부기 행(VV5) — 지문·내용 지문에서 뺀다
// 'ownedDataVersion'·'legacyOriginals': 옛 데이터 변환의 기기 표시와 바꾸기 전 원본(PLAN v2.7 3.4·3.6) — 백업·지문·동기화에서 뺀다
export const SYNC_BOOKKEEPING_KEYS: readonly string[] = [...LEGACY_GIST_SETTINGS, 'nativeImport', 'nativeRestTimer', 'ownedDataVersion', 'legacyOriginals'];

/** 동기화 부기 키를 뺀 설정 행. 지문과 내용 지문이 같은 식을 쓴다 */
function withoutBookkeeping(rows: SettingRow[]): SettingRow[] {
  return rows.filter((r) => !SYNC_BOOKKEEPING_KEYS.includes(r.key));
}

export function fingerprintPayload(file: BackupFile): string {
  const { exportedAt: _ignored, ...rest } = file;
  return JSON.stringify({
    ...rest,
    settings: withoutBookkeeping([...rest.settings]).sort((a, b) =>
      a.key.localeCompare(b.key),
    ),
  });
}

/** 백업에서 `app`·`schemaVersion`·`exportedAt`을 뺀 일곱 테이블 (VV5) */
export type BackupTables = Required<
  Omit<BackupFile, "app" | "schemaVersion" | "exportedAt">
>;

/** 옛 백업에 없는 세 테이블을 []로 (웹 restoreBackup의 `?? []`와 같다). 재기·지문은 늘 이 값에 */
export function toTables(file: BackupFile): BackupTables {
  return {
    routines: file.routines,
    exercises: file.exercises,
    sessions: file.sessions,
    settings: file.settings,
    exerciseNotes: file.exerciseNotes ?? [],
    dietPlans: file.dietPlans ?? [],
    dietDays: file.dietDays ?? [],
  };
}

function byKey<T>(rows: T[], key: (r: T) => string): T[] {
  return [...rows].sort((a, b) => {
    const x = key(a);
    const y = key(b);
    return x < y ? -1 : x > y ? 1 : 0;
  });
}

/** 각 테이블을 기본키로 정렬 */
export function sortTables(t: BackupTables): BackupTables {
  return {
    routines: byKey(t.routines, (r) => r.id),
    exercises: byKey(t.exercises, (r) => r.id),
    sessions: byKey(t.sessions, (r) => r.id),
    settings: byKey(t.settings, (r) => r.key),
    exerciseNotes: byKey(t.exerciseNotes, (r) => r.recordKey),
    dietPlans: byKey(t.dietPlans, (r) => r.id),
    dietDays: byKey(t.dietDays, (r) => r.date),
  };
}

export function makeBackup(tables: BackupTables): BackupFile {
  const sorted = sortTables(tables);
  return {
    ...sorted,
    app: APP_ID,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    settings: withoutBookkeeping(stripSecrets(sorted.settings)),
  };
}

/** 내용 지문 원본: 정렬하고 부기 키를 뺀 JSON. 해시하지 않는다 (VV5) */
export function contentDigest(t: BackupTables): string {
  const sorted = sortTables(t);
  return JSON.stringify({ ...sorted, settings: withoutBookkeeping(sorted.settings) });
}

export interface BackupSummary {
  routines: number;
  exercises: number;
  sessions: number;
  settings: number;
  exportedAt: string;
  oldestSession: string | null;
  newestSession: string | null;
}

export function summarizeBackup(file: BackupFile): BackupSummary {
  const dates = file.sessions.map((s) => s.date).sort();
  return {
    routines: file.routines.length,
    exercises: file.exercises.length,
    sessions: file.sessions.length,
    settings: file.settings.length,
    exportedAt: file.exportedAt,
    oldestSession: dates[0] ?? null,
    newestSession: dates[dates.length - 1] ?? null,
  };
}

/**
 * 파싱 + 검증. 되돌릴 수 없는 전체 교체를 하기 전에 형태를 확인한다.
 * 통과하지 못하면 예외 대신 문제 목록을 돌려준다 (화면에 그대로 보여주기 위해).
 */
export function parseBackup(
  text: string,
): { file: BackupFile } | { problems: string[] } {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (err) {
    return {
      problems: [
        `JSON 파싱 실패: ${err instanceof Error ? err.message : String(err)}`,
      ],
    };
  }

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { problems: ['백업 파일은 JSON 객체여야 합니다'] };
  }
  const problems: string[] = [];
  const obj = raw as Partial<BackupFile>;

  if (obj.app !== APP_ID) {
    problems.push(`이 앱의 백업이 아닙니다 (app: ${JSON.stringify(obj.app)})`);
  }
  if (typeof obj.schemaVersion !== "number") {
    problems.push("schemaVersion이 없습니다");
  } else if (obj.schemaVersion > SCHEMA_VERSION) {
    problems.push(
      `더 새로운 스키마입니다 (파일 v${obj.schemaVersion} > 앱 v${SCHEMA_VERSION}). 앱을 업데이트하세요`,
    );
  }
  for (const key of [
    "routines",
    "exercises",
    "sessions",
    "settings",
  ] as const) {
    if (!Array.isArray(obj[key])) problems.push(`${key}가 배열이 아닙니다`);
  }
  // v1 백업에는 없다. 있으면 배열이어야 한다
  if (obj.exerciseNotes !== undefined && !Array.isArray(obj.exerciseNotes)) {
    problems.push("exerciseNotes가 배열이 아닙니다");
  }
  // v3+ 식단. 구버전 백업에는 없다
  for (const key of ["dietPlans", "dietDays"] as const) {
    if (obj[key] !== undefined && !Array.isArray(obj[key])) {
      problems.push(`${key}가 배열이 아닙니다`);
    }
  }

  let file = raw as BackupFile;

  if (problems.length === 0) {
    // 세션의 최소 형태 검사 — 하나라도 깨져 있으면 복원 후 화면이 터진다
    const sessions = obj.sessions as Session[];
    for (const [i, s] of sessions.entries()) {
      if (
        typeof s?.id !== "string" ||
        typeof s?.date !== "string" ||
        !Array.isArray(s?.entries)
      ) {
        problems.push(`sessions[${i}]의 형태가 올바르지 않습니다`);
        break;
      }
    }

    // 루틴 정합성도 검사한다. muscleSets 합이 어긋난 루틴이 복원되면 §4 제안 로직과
    // §5.1 대시보드가 서로 다른 숫자를 말하기 시작하고 원인 추적이 매우 어렵다.
    // (설정 → 루틴 가져오기 경로는 이미 검증하는데 복원 경로만 빠져 있었다)
    // 보정을 검증 **전에** 하고, 보정된 것을 그대로 복원한다 (원본을 되쓰면 의미가 없다)
    // 옛 짐박스 모양(루틴·종목)도 여기서 일반 데이터로 바꾼다 — 백업 안의 주 횟수·힙 쓰러스트 설정으로 (PLAN v2.7 3.7)
    const repaired = { ...(raw as BackupFile), routines: (obj.routines as RoutineTemplate[]).map(repairLegacyRoutine) };
    const { routines, exercises } = upgradeLegacyData(toTables(repaired)).tables;
    file = { ...repaired, routines, exercises };
    for (const [i, routine] of routines.entries()) {
      try {
        if (!routine || typeof routine.id !== 'string' || typeof routine.name !== 'string') throw new Error();
        for (const p of validateRoutine(routine, exercises)) {
          problems.push(`routines/${routine.id}: ${p}`);
        }
      } catch {
        problems.push(`routines[${i}]의 형태가 올바르지 않습니다`);
      }
    }
  }

  return problems.length > 0 ? { problems } : { file };
}
