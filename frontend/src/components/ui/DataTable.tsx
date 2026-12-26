import { useMemo, useState, type ReactNode } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, ChevronsUpDown, ChevronUp } from 'lucide-react'

export interface Column<T> {
    key: string
    header: string
    cell: (row: T) => ReactNode
    /** Có `sort` thì cột bấm để sắp xếp được */
    sort?: (row: T) => string | number
    align?: 'left' | 'right' | 'center'
}

interface DataTableProps<T> {
    columns: Column<T>[]
    rows: T[]
    rowKey: (row: T) => string
    pageSize?: number
    empty?: string
    label: string
    server?: {
        page: number
        total: number
        sortKey: string
        dir: 'asc' | 'desc'
        onPage: (page: number) => void
        onSort: (key: string) => void
    }
}

export default function DataTable<T>({ columns, rows, rowKey, pageSize = 5, empty = 'Không có dữ liệu', label, server }: DataTableProps<T>) {
    const [localSortKey, setSortKey] = useState<string | null>(null)
    const [localDir, setDir] = useState<'asc' | 'desc'>('asc')
    const [page, setPage] = useState(0)
    const sortKey = server?.sortKey ?? localSortKey
    const dir = server?.dir ?? localDir

    const sorted = useMemo(() => {
        if (server) return rows
        const col = columns.find((c) => c.key === sortKey)
        if (!col?.sort) return rows
        const f = col.sort
        const k = dir === 'asc' ? 1 : -1
        return [...rows].sort((a, b) => {
            const x = f(a)
            const y = f(b)
            if (typeof x === 'number' && typeof y === 'number') return (x - y) * k
            return String(x).localeCompare(String(y), 'vi') * k
        })
    }, [rows, columns, sortKey, dir, server])

    const total = server?.total ?? sorted.length
    const soTrang = Math.max(1, Math.ceil(total / pageSize))
    const trang = Math.min(server?.page ?? page, soTrang - 1)
    const tu = trang * pageSize
    const hienThi = server ? rows : sorted.slice(tu, tu + pageSize)
    const doiTrang = server?.onPage ?? setPage

    function doiSapXep(key: string) {
        if (server) {
            server.onSort(key)
            return
        }
        if (sortKey === key) setDir((d) => (d === 'asc' ? 'desc' : 'asc'))
        else {
            setSortKey(key)
            setDir('asc')
        }
        setPage(0)
    }

    return (
        <div className="ax-table-wrap">
            <div className="ax-table-scroll" tabIndex={0} role="region" aria-label={`${label} · cuộn bảng`}>
                <table className="ax-table" aria-label={label}>
                    <thead>
                        <tr>
                            {columns.map((c) => {
                                const dangSort = sortKey === c.key
                                return (
                                    <th
                                        key={c.key}
                                        scope="col"
                                        className={`align-${c.align ?? 'left'}`}
                                        aria-sort={dangSort ? (dir === 'asc' ? 'ascending' : 'descending') : undefined}
                                    >
                                        {c.sort ? (
                                            <button type="button" className="ax-th-btn" onClick={() => doiSapXep(c.key)}>
                                                {c.header}
                                                {dangSort ? (dir === 'asc' ? <ChevronUp size={14} /> : <ChevronDown size={14} />) : <ChevronsUpDown size={14} />}
                                            </button>
                                        ) : (
                                            c.header
                                        )}
                                    </th>
                                )
                            })}
                        </tr>
                    </thead>
                    <tbody>
                        {hienThi.length === 0 ? (
                            <tr>
                                <td colSpan={columns.length} className="ax-empty">{empty}</td>
                            </tr>
                        ) : (
                            hienThi.map((r) => (
                                <tr key={rowKey(r)}>
                                    {columns.map((c) => (
                                        <td key={c.key} className={`align-${c.align ?? 'left'}`}>{c.cell(r)}</td>
                                    ))}
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
            {total > pageSize && (
                <div className="ax-pager">
                    <span>
                        {tu + 1}–{Math.min(tu + pageSize, total)} / {total}
                    </span>
                    <div className="ax-pager-btns">
                        <button type="button" className="ax-icon-btn" aria-label="Trang trước" disabled={trang === 0} onClick={() => doiTrang(trang - 1)}>
                            <ChevronLeft size={16} />
                        </button>
                        <span>Trang {trang + 1}/{soTrang}</span>
                        <button type="button" className="ax-icon-btn" aria-label="Trang sau" disabled={trang >= soTrang - 1} onClick={() => doiTrang(trang + 1)}>
                            <ChevronRight size={16} />
                        </button>
                    </div>
                </div>
            )}
        </div>
    )
}
