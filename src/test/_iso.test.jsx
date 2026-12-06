import { describe, it } from 'vitest'
describe('iso', () => {
  it('try importing EventModal', async () => {
    try {
      const mod = await import('../components/landing/EventModal.jsx')
      console.log('EventModal keys:', Object.keys(mod))
      console.log('default:', mod.default)
    } catch (e) {
      console.log('IMPORT ERROR:', e.message)
    }
  })
})
