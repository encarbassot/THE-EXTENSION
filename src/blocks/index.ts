import { registerBlock } from './registry'
import { ElioTriggerTextSelect } from './built-in/ElioTriggerTextSelect'
import { ElioActionCopy } from './built-in/ElioActionCopy'
import { ElioActionTTS } from './built-in/ElioActionTTS'
import { ElioActionSearch } from './built-in/ElioActionSearch'
import { ElioActionTranslate } from './built-in/ElioActionTranslate'
import { ElioTransformUppercase, ElioTransformTrim } from './built-in/ElioTransforms'
import { ElioTriggerLoginFormDetected } from './built-in/ElioTriggerLoginFormDetected'

export function registerAllBlocks(): void {
  registerBlock(ElioTriggerTextSelect)
  registerBlock(ElioActionCopy)
  registerBlock(ElioActionTTS)
  registerBlock(ElioActionSearch)
  registerBlock(ElioActionTranslate)
  registerBlock(ElioTransformUppercase)
  registerBlock(ElioTransformTrim)
  registerBlock(ElioTriggerLoginFormDetected)
}
