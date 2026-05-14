import styles from '../../omnibar/omnibar.css?inline'
import dropdownStyles from '../../../elio-react-components/components/elio-inputs/InputDropdown/InputDropdown.css?inline'
import { mountPlaneHost } from './PlaneHost'

export class PlaneManager {
  readonly shadow: ShadowRoot

  constructor() {
    const host = document.createElement('div')
    host.id = 'yggdrasil-bifrost-host'
    host.style.cssText = 'position:fixed;top:0;left:0;width:0;height:0;z-index:2147483647;'
    document.body.appendChild(host)

    const shadow = host.attachShadow({ mode: 'open' })
    const styleEl = document.createElement('style')
    styleEl.textContent = styles + '\n' + dropdownStyles
    shadow.appendChild(styleEl)

    mountPlaneHost(shadow)
    this.shadow = shadow
  }
}
