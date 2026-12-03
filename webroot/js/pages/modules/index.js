import { exec, toast } from '../../kernelsu.js'

import { whichCurrentPage } from '../navbar.js'
import { getStrings } from '../pageLoader.js'

async function _getReZygiskState() {
  let stateCmd = await exec('/system/bin/cat /data/adb/rezygisk/state.json')
  if (stateCmd.errno !== 0) {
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

async function _getModuleNames(modules) {
  const safeIdRe = /^[a-zA-Z0-9._-]+$/
  const fullCommand = modules.map((mod) => {
    if (!safeIdRe.test(mod.id)) return `printf "\\n\\n"`
    const propPath = `/data/adb/modules/${mod.id}/module.prop`

    return `if test -f '${propPath}'; then /system/bin/grep '^name=' '${propPath}' | /system/bin/cut -d '=' -f 2- 2>/dev/null || true; fi ; printf "\\n"`
  }).join(' ; ')

  const result = await exec(fullCommand)
  if (result.errno !== 0) {
    toast('Failed to retrieve module names')

    return null
  }

  return result.stdout.split('\n\n')
}

async function _updateDynamicElement() {
  const ReZygiskState = await _getReZygiskState()
  if (!ReZygiskState) return

  const all_modules = []
  const strings = await getStrings(whichCurrentPage())

  if (ReZygiskState.rezygiskd) Object.keys(ReZygiskState.rezygiskd).forEach((daemon_bit) => {
    const daemon = ReZygiskState.rezygiskd[daemon_bit]

    if (daemon.modules && daemon.modules.length > 0) {
      daemon.modules.forEach((module_id) => {
        const module = all_modules.find((mod) => mod.id === module_id)
        if (module) {
          module.bitsUsed.push(daemon_bit)
        } else {
          all_modules.push({
            id: module_id,
            name: null,
            bitsUsed: [ daemon_bit ]
          })
        }
      })
    }
  })

  if (all_modules.length !== 0) {
    const modules_list = document.getElementById('modules_list')
    modules_list.innerHTML = ''
    const emptyEl = document.createElement('div')
    emptyEl.id = 'modules_list_not_avaliable'
    emptyEl.className = 'not_avaliable'
    emptyEl.style.display = 'none'
    emptyEl.textContent = strings.notAvaliable
    modules_list.appendChild(emptyEl)

    const module_names = await _getModuleNames(all_modules)
    if (module_names) {
      all_modules.forEach((mod, i) => {
        const parsed = module_names[i] ? module_names[i].trim() : ''
        mod.name = parsed || mod.id
      })
    } else {
      all_modules.forEach((mod) => { mod.name = mod.id })
    }

    all_modules.forEach((module) => {
      const card = document.createElement('div')
      card.className = 'dim card'
      card.style.cssText = 'padding: 25px 15px; cursor: pointer;'

      const title = document.createElement('div')
      title.className = 'dimc'
      title.style.fontSize = '1.1em'
      title.textContent = module.name

      const desc = document.createElement('div')
      desc.className = 'dimc desc'
      desc.style.cssText = 'font-size: 0.9em; margin-top: 3px; white-space: nowrap; align-items: center; display: flex;'

      const archLabel = document.createElement('div')
      archLabel.className = 'dimc arch_desc'
      archLabel.textContent = strings.arch

      const archVal = document.createElement('div')
      archVal.className = 'dimc'
      archVal.style.marginLeft = '5px'
      archVal.textContent = module.bitsUsed.join(' / ')

      desc.appendChild(archLabel)
      desc.appendChild(archVal)
      card.appendChild(title)
      card.appendChild(desc)
      modules_list.appendChild(card)
    })
  }
}

export async function loadOnce() {

}

export async function loadOnceView() {
  _updateDynamicElement()
}

export async function onceViewAfterUpdate() {
  _updateDynamicElement()
}

export async function load() {

}
