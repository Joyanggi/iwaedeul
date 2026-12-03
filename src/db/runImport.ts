import { parseBackup, type BackupFile } from '../core/backup'
import { formatDateTimeLocal } from '../core/dates'
import { GistError, type BackupGist } from '../core/gist'
import type { RecordTotals } from '../core/recordTotals'
import type { ImportOutcome } from './importBackup'

/** 문구 D·G (PLAN v2.1 화면 문구) */
export const MESSAGE_MISMATCH = '가져온 값이 백업과 달라 되돌렸습니다. 이 기기의 기록은 가져오기 전 그대로입니다.'
export const MESSAGE_ENGINE_ERROR = '가져오는 중 오류가 나 되돌렸습니다. 이 기기의 기록은 가져오기 전 그대로입니다.'

export const STEP_FIND = '백업 찾는 중…'
export const STEP_FETCH = '받는 중…'
export const STEP_WRITE = '넣고 확인하는 중…'

/** 화면이 넘겨 주는 의존성. 테스트는 가짜를 넘긴다 */
export interface ImportDeps {
  /** 입력칸 값 — 비었으면 저장된 토큰을 쓴다 */
  input: string
  getStoredToken(): Promise<string | null>
  saveToken(value: string): Promise<void>
  findBackupGist(token: string): Promise<BackupGist>
  readGist(token: string, gistId: string): Promise<{ content: string }>
  sessionCount(): number
  /** 문구 C. 인자는 백업 시각 `YYYY-MM-DD HH:mm` */
  confirmReplace(exportedAtLabel: string): Promise<boolean>
  importBackup(file: BackupFile, now: Date): ImportOutcome
  /** 화면이 한 프레임 그리게 양보한다 — 엔진이 동기라 UI 스레드를 막기 전에 */
  yieldFrame(): Promise<void>
  setStep(text: string | null): void
  setRunning(on: boolean): void
}

export type ImportResult =
  | { kind: 'cancelled' }
  | { kind: 'failed'; title: string; message?: string }
  | { kind: 'result'; mismatch: boolean; before: RecordTotals; after: RecordTotals; digestMatch: boolean; exportedAtLabel: string }

const MAX_PROBLEM_LINES = 3

function problemsMessage(problems: string[]): string {
  const shown = problems.slice(0, MAX_PROBLEM_LINES)
  const rest = problems.length - shown.length
  return (rest > 0 ? [...shown, `외 ${rest}건`] : shown).join('\n')
}

/** 찾기 → 받기 → 검사 → (확인) → 넣고 확인. 던지지 않는다. 도는 중 표시는 어느 갈래든 꺼진다 */
export async function runImport(deps: ImportDeps): Promise<ImportResult> {
  deps.setRunning(true)
  try {
    const typed = deps.input.trim()
    const token = typed !== '' ? typed : await deps.getStoredToken()
    if (!token) return { kind: 'failed', title: '토큰을 입력해 주세요.' }

    let file: BackupFile
    try {
      deps.setStep(STEP_FIND)
      const gist = await deps.findBackupGist(token)
      deps.setStep(STEP_FETCH)
      const { content } = await deps.readGist(token, gist.id)
      const parsed = parseBackup(content)
      if ('problems' in parsed) return { kind: 'failed', title: '백업 파일에 문제가 있습니다.', message: problemsMessage(parsed.problems) }
      file = parsed.file
    } catch (e) {
      return { kind: 'failed', title: e instanceof GistError ? e.message : '백업을 받지 못했습니다.', message: e instanceof GistError ? undefined : String((e as Error)?.message ?? e) }
    }

    // 받는 데 성공한 뒤에만 저장한다 — 틀린 토큰이 키체인에 남지 않게
    if (typed !== '') {
      try {
        await deps.saveToken(typed)
      } catch (e) {
        return { kind: 'failed', title: '토큰을 키체인에 저장하지 못했습니다.', message: String((e as Error)?.message ?? e) }
      }
    }

    const exportedAtLabel = formatDateTimeLocal(file.exportedAt)
    if (deps.sessionCount() >= 1 && !(await deps.confirmReplace(exportedAtLabel))) return { kind: 'cancelled' }

    deps.setStep(STEP_WRITE)
    await deps.yieldFrame()
    let outcome: ImportOutcome
    try {
      outcome = deps.importBackup(file, new Date())
    } catch (e) {
      outcome = { ok: false, reason: 'error', message: String((e as Error)?.message ?? e) }
    }
    if (outcome.ok) return { kind: 'result', mismatch: false, before: outcome.before, after: outcome.after, digestMatch: true, exportedAtLabel }
    if (outcome.reason === 'mismatch') {
      return { kind: 'result', mismatch: true, before: outcome.before, after: outcome.after, digestMatch: outcome.digestMatch, exportedAtLabel }
    }
    return { kind: 'failed', title: MESSAGE_ENGINE_ERROR, message: outcome.message }
  } finally {
    deps.setStep(null)
    deps.setRunning(false)
  }
}
