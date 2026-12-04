import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import DataTable, { type Column } from './DataTable'

interface Dong { id: string; ten: string; tien: number }
const rows: Dong[] = Array.from({ length: 12 }, (_, i) => ({ id: `r${i}`, ten: `Học viên ${String.fromCharCode(76 - i)}`, tien: (i + 1) * 1000 }))
const cols: Column<Dong>[] = [
    { key: 'ten', header: 'Tên', sort: (r) => r.ten, cell: (r) => r.ten },
    { key: 'tien', header: 'Tiền', align: 'right', sort: (r) => r.tien, cell: (r) => String(r.tien) },
    { key: 'ghi', header: 'Ghi chú', cell: () => '—' },
]
const bodyRows = () => within(screen.getAllByRole('rowgroup')[1]).getAllByRole('row')
const cell = (i: number, c: number) => within(bodyRows()[i]).getAllByRole('cell')[c].textContent

describe('DataTable', () => {
    it('phân trang: hiển thị đúng số dòng, chuyển trang và khóa nút ở hai đầu', () => {
        render(<DataTable label="Bảng thử" columns={cols} rows={rows} rowKey={(r) => r.id} pageSize={5} />)
        expect(bodyRows()).toHaveLength(5)
        expect(screen.getByText('1–5 / 12')).toBeTruthy()
        expect((screen.getByLabelText('Trang trước') as HTMLButtonElement).disabled).toBe(true)
        fireEvent.click(screen.getByLabelText('Trang sau'))
        fireEvent.click(screen.getByLabelText('Trang sau'))
        expect(bodyRows()).toHaveLength(2)
        expect(screen.getByText('11–12 / 12')).toBeTruthy()
        expect((screen.getByLabelText('Trang sau') as HTMLButtonElement).disabled).toBe(true)
    })

    it('sắp xếp số tăng rồi giảm khi bấm lại, và quay về trang đầu', () => {
        render(<DataTable label="Bảng thử" columns={cols} rows={rows} rowKey={(r) => r.id} pageSize={5} />)
        fireEvent.click(screen.getByLabelText('Trang sau'))
        fireEvent.click(screen.getByRole('button', { name: /Tiền/ }))
        expect(screen.getByText('1–5 / 12')).toBeTruthy()
        expect(cell(0, 1)).toBe('1000')
        fireEvent.click(screen.getByRole('button', { name: /Tiền/ }))
        expect(cell(0, 1)).toBe('12000')
        expect(screen.getByRole('columnheader', { name: /Tiền/ }).getAttribute('aria-sort')).toBe('descending')
    })

    it('sắp xếp chữ theo tiếng Việt', () => {
        render(<DataTable label="Bảng thử" columns={cols} rows={rows} rowKey={(r) => r.id} pageSize={20} />)
        fireEvent.click(screen.getByRole('button', { name: /Tên/ }))
        const mongDoi = rows.map((r) => r.ten).sort((a, b) => a.localeCompare(b, 'vi'))
        expect(bodyRows().map((_, i) => cell(i, 0))).toEqual(mongDoi)
    })

    it('cột không có sort thì không có nút sắp xếp', () => {
        render(<DataTable label="Bảng thử" columns={cols} rows={rows} rowKey={(r) => r.id} />)
        expect(screen.queryByRole('button', { name: 'Ghi chú' })).toBeNull()
    })

    it('không có dữ liệu thì hiện thông báo và không hiện phân trang', () => {
        render(<DataTable label="Bảng thử" columns={cols} rows={[]} rowKey={(r) => r.id} empty="Chưa có gì" />)
        expect(screen.getByText('Chưa có gì')).toBeTruthy()
        expect(screen.queryByLabelText('Trang sau')).toBeNull()
    })

    it('ít hơn một trang thì không hiện phân trang', () => {
        render(<DataTable label="Bảng thử" columns={cols} rows={rows.slice(0, 3)} rowKey={(r) => r.id} pageSize={5} />)
        expect(screen.queryByLabelText('Trang sau')).toBeNull()
    })
})