import { exec, toast } from '../../kernelsu.js'

import { whichCurrentPage } from '../navbar.js'
import { getStrings } from '../pageLoader.js'

let rzState = {
  actuallyWorking: 0,
  expectedWorking: 0
}

function _hideLoadingScreen() {
  window.__rzBooted = true
  const el = document.getElementById('loading_screen')
  if (el) el.style.display = 'none'
}

async function _safeExec(cmd) {
  try {
    return await exec(cmd)
  } catch {
    return { errno: 1, stdout: '', stderr: '' }
  }
}

async function _getReZygiskState() {
  const stateCmd = await _safeExec('/system/bin/cat /data/adb/rezygisk/state.json')
  if (!stateCmd || stateCmd.errno !== 0) {
    toast('Error getting state of ReZygisk!')

    return;
  }

  try {
    const ReZygiskState = JSON.parse(stateCmd.stdout)
    return ReZygiskState
  } catch {
    return null;
  }
}

async function _getVersion() {
  const moduleProp = await _safeExec('cat /data/adb/modules/rezygisk/module.prop')
  if (!moduleProp || moduleProp.errno !== 0) {
    toast('Error getting state of ReZygisk!')

    return '???'
  }

  let version = '???'
  moduleProp.stdout.split('\n').forEach((line) => {
    if (line.startsWith('version=')) version = line.slice('version='.length).trim()
  })

  return version || '???'
}

async function _getKernelString() {
  const unameCmd = await _safeExec('/system/bin/uname -r')
  if (!unameCmd || unameCmd.errno !== 0) {
    toast('Error getting kernel version!')
    return '???'
  }

  if (unameCmd.stdout && unameCmd.stdout.length !== 0) {
    return unameCmd.stdout.trim()
  } else {
    return '???'
  }
}

async function _getAndroidVersion() {
  const androidVersionCmd = await _safeExec('/system/bin/getprop ro.build.version.release')
  if (!androidVersionCmd || androidVersionCmd.errno !== 0) {
    toast('Error getting android version!')
    return '???'
  }

  if (androidVersionCmd.stdout && androidVersionCmd.stdout.length !== 0) {
    return androidVersionCmd.stdout.trim()
  } else {
    return '???'
  }
}

async function _updateDynamicElement(firstRun, ReZygiskState, strings) {
  const rootCss = document.querySelector(':root')
  const rz_state = document.getElementById('rz_state')
  const rz_icon_state = document.getElementById('rz_icon_state')
  const zygote_class = document.getElementById('zygote_class')

  const zygote_divs = [
    document.getElementById('zygote64'),
    document.getElementById('zygote32')
  ]

  const zygote_status_divs = [
    document.getElementById('zygote64_status'),
    document.getElementById('zygote32_status')
  ]

  if (!rz_state || !rz_icon_state || !zygote_class || !zygote_divs[0] || !zygote_divs[1] || !strings) return

  /* INFO: Just ensure that they won't appear unless there's info */
  zygote_divs.forEach((zygote_div) => {
    zygote_div.style.display = 'none'
  })

  if (ReZygiskState == null) {
    rz_state.textContent = strings.unknown
    rz_icon_state.innerHTML = '<img class="brightc" src="assets/mark.svg">'
    zygote_class.style.display = 'none'
    /* INFO: This hides the throbber screen */
    _hideLoadingScreen()
    return;
  }

  rzState.expectedWorking = ReZygiskState.zygote === undefined ? 0 : (ReZygiskState.zygote['64'] !== undefined ? 1 : 0) + (ReZygiskState.zygote['32'] !== undefined ? 1 : 0)
  rzState.actuallyWorking = 0

  if (ReZygiskState.zygote !== undefined && ReZygiskState.zygote['64'] !== undefined) {
    const zygote64 = ReZygiskState.zygote['64']

    zygote_divs[0].style.display = 'block'

    switch (zygote64) {
      case 1: {
        zygote_status_divs[0].textContent = strings.info.zygote.injected

        rzState.actuallyWorking++

        break
      }
      case 0: zygote_status_divs[0].textContent = strings.info.zygote.notInjected; break
      default: zygote_status_divs[0].textContent = strings.info.zygote.unknown
    }
  }

  if (ReZygiskState.zygote !== undefined && ReZygiskState.zygote['32'] !== undefined) {
    const zygote32 = ReZygiskState.zygote['32']

    zygote_divs[1].style.display = 'block'

    switch (zygote32) {
      case 1: {
        zygote_status_divs[1].textContent = strings.info.zygote.injected

        rzState.actuallyWorking++

        break
      }
      case 0: zygote_status_divs[1].textContent = strings.info.zygote.notInjected; break
      default: zygote_status_divs[1].textContent = strings.info.zygote.unknown
    }
  }

  if (rzState.expectedWorking === 0 || rzState.actuallyWorking === 0) {
    rz_state.textContent = strings.status.notWorking
    rootCss.style.removeProperty('--bright')
    rz_icon_state.innerHTML = '<img class="brightc" src="assets/mark.svg">'
    zygote_class.style.display = 'none'
  } else if (rzState.expectedWorking === rzState.actuallyWorking) {
    rz_state.textContent = strings.status.ok
    zygote_class.style.display = ''

    rootCss.style.setProperty('--bright', '#545454')
    rz_icon_state.innerHTML = '<img class="brightc" src="assets/tick.svg">'
  } else {
    rz_state.textContent = strings.status.partially
    zygote_class.style.display = ''

    rootCss.style.setProperty('--bright', '#766000')
    rz_icon_state.innerHTML = '<img class="brightc" src="assets/warn.svg">'
  }

  if (ReZygiskState.zygote === undefined) {
    zygote_class.style.display = 'none'
  }
}

export async function loadOnce() {

}

export async function loadOnceView() {
  const [version, kernel, android, ReZygiskState, strings] = await Promise.all([
    _getVersion(),
    _getKernelString(),
    _getAndroidVersion(),
    _getReZygiskState(),
    getStrings('home')
  ])

  const versionEl = document.getElementById('version_code')
  const kernelEl = document.getElementById('kernel_version_div')
  const androidEl = document.getElementById('android_version_div')
  const rootImplEl = document.getElementById('root_impl')

  if (versionEl) versionEl.textContent = version
  if (kernelEl) kernelEl.textContent = kernel
  if (androidEl) androidEl.textContent = android

  let root_impl = ReZygiskState ? ReZygiskState.root : null
  if (!root_impl) root_impl = strings ? strings.unknown : '???'

  if (rootImplEl) rootImplEl.textContent = root_impl

  await _updateDynamicElement(true, ReZygiskState, strings)

  /* INFO: This hides the throbber screen */
  _hideLoadingScreen()
}

export async function onceViewAfterUpdate() {
  return loadOnceView()
}

export async function load() {

}
