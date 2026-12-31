import { describe, expect, it } from 'vitest'
import { advance, engineMetrics, graphemes, initialEngine, typeInput } from '@/lib/typingEngine'
const lines = [{id:'a',time:0,endTime:5,text:'abc'}, {id:'b',time:5,endTime:10,text:'de'}]
describe('typing state', () => {
  it('includes the final keystroke', () => {
    const first=typeInput(initialEngine(),'abc',lines,'normal').state
    const end=typeInput(first,'de',lines,'normal').state
    expect(end.done).toBe(true)
    expect(engineMetrics(end,lines,60)).toMatchObject({correctChars:5, completionRate:100, netWpm:1})
  })
  it('does not inflate progress by correcting the same position', () => {
    let s=typeInput(initialEngine(),'a',lines,'normal').state
    s=typeInput(s,'',lines,'normal').state
    s=typeInput(s,'a',lines,'normal').state
    expect(engineMetrics(s,lines,60)).toMatchObject({correctChars:2, completionRate:20})
  })
  it('requires exact practice lines and resets challenge errors', () => {
    expect(typeInput(initialEngine(),'abx',lines,'practice').state.line).toBe(0)
    expect(typeInput(initialEngine(),'abx',lines,'challenge').state.buffer).toBe('')
  })
  it('does not count skipped lyrics as typed', () => expect(engineMetrics(advance(initialEngine(), lines),lines,10).completionRate).toBe(0))
  it('recognizes combined Unicode letters', () => expect(graphemes('e\u0301😊')).toEqual(['é','😊']))
})
