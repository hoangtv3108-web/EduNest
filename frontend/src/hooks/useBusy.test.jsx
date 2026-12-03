import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { useBusy } from './useBusy'

describe('useBusy', () => {
    it('bấm đúp: lần thứ hai bị bỏ qua khi lần đầu chưa xong', async () => {
        const { result } = renderHook(() => useBusy())
        let giai
        let soLanChay = 0
        const treo = () => { soLanChay++; return new Promise((r) => { giai = r }) }

        let p1
        await act(async () => { p1 = result.current.run('luu', treo) })
        expect(result.current.isBusy('luu')).toBe(true)

        await act(async () => { await result.current.run('luu', treo) })
        expect(soLanChay).toBe(1)

        await act(async () => { giai(); await p1 })
        expect(result.current.isBusy('luu')).toBe(false)
    })

    it('khoá khác nhau không chặn nhau, và lỗi vẫn nhả khoá', async () => {
        const { result } = renderHook(() => useBusy())
        await act(async () => {
            await expect(result.current.run('a', async () => { throw new Error('loi') })).rejects.toThrow('loi')
        })
        expect(result.current.isBusy('a')).toBe(false)
        let chay = false
        await act(async () => { await result.current.run('b', async () => { chay = true }) })
        expect(chay).toBe(true)
    })
})