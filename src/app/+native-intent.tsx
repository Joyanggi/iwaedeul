import { isCloudAuthRedirect } from '../core/cloudOAuth'

export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }) {
  try {
    if (isCloudAuthRedirect(new URL(path))) return initial ? '/settings' : null
  } catch {
    // 상대 경로는 라우터에서 처리한다.
  }
  return path
}
