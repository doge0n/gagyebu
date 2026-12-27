import { showToast } from '../components/Toast'

declare const __BUILD_TIME__: string

/** 지금 실행 중인 버전이 만들어진 시각 */
export const BUILD_TIME = new Date(__BUILD_TIME__)

/** 적던 내용이 있으면 새로고침으로 날리지 않는다 */
function isTyping(): boolean {
  const el = document.activeElement
  return document.querySelector('[role=dialog]') != null || ((el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) && el.value !== '')
}

/**
 * 새 버전을 뒤에서 다 받으면 화면도 새 버전으로 바꾼다.
 * 휴대폰은 앱을 닫지 않고 다시 띄우는 일이 많아, 화면에 돌아올 때마다 확인한다.
 */
export function watchAppUpdate() {
  const sw = navigator.serviceWorker
  if (!sw) return
  let hadController = !!sw.controller
  sw.addEventListener('controllerchange', () => {
    // 처음 설치할 때는 이미 최신 화면
    if (!hadController) {
      hadController = true
      return
    }
    if (isTyping()) showToast('새 버전이 준비됐어요', { label: '새로고침', onClick: () => location.reload() })
    else location.reload()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void sw.getRegistration().then((r) => r?.update()).catch(() => {})
  })
}

/** 설정의 '새 버전 확인'. 새 버전이 있으면 받은 뒤 위에서 화면을 바꾼다 */
export async function checkAppUpdate() {
  try {
    const reg = await navigator.serviceWorker?.getRegistration()
    if (!reg) return location.reload()
    await reg.update()
    showToast(reg.installing || reg.waiting ? '새 버전을 받고 있어요' : '최신 버전이에요')
  } catch {
    showToast('확인하지 못했어요. 인터넷 연결을 확인하세요')
  }
}
