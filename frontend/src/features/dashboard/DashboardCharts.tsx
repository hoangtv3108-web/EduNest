import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { TongQuan } from '../../api/portalApi'
import { formatVND } from '../../lib/format'

const compactVnd = new Intl.NumberFormat('vi-VN', { notation: 'compact', maximumFractionDigits: 1 })
const margin = { top: 8, right: 8, left: 0, bottom: 0 }

export function TuitionChart({ data }: { data: TongQuan['thuTheoThang'] }) {
    return (
        <ResponsiveContainer width="100%" height={250}>
            <BarChart data={data} margin={margin}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#DCE3F0" />
                <XAxis dataKey="nhan" tickFormatter={value => `${String(value).slice(5, 7)}/${String(value).slice(0, 4)}`}
                    tick={{ fontSize: 12, fill: '#546485' }} />
                <YAxis tickFormatter={(value: number) => compactVnd.format(value)} width={44} tick={{ fontSize: 12, fill: '#546485' }} />
                <Tooltip formatter={value => formatVND(Number(value))} />
                <Legend formatter={value => <span style={{ color: 'var(--ax-text-sub)' }}>{value}</span>} />
                <Bar isAnimationActive={false} dataKey="daThu" name="Đã thu" fill="var(--ax-primary)" radius={[4, 4, 0, 0]} />
                <Bar isAnimationActive={false} dataKey="conNo" name="Còn nợ" fill="#9DB3F4" radius={[4, 4, 0, 0]} />
            </BarChart>
        </ResponsiveContainer>
    )
}

export function AttendanceChart({ data }: { data: TongQuan['chuyenCan'] }) {
    return (
        <ResponsiveContainer width="100%" height={240}>
            <LineChart data={data} margin={margin}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#DCE3F0" />
                <XAxis dataKey="nhan" tick={{ fontSize: 11, fill: '#546485' }} />
                <YAxis domain={[0, 100]} unit="%" width={40} tick={{ fontSize: 11, fill: '#546485' }} />
                <Tooltip formatter={value => `${value}%`} />
                <Line isAnimationActive={false} type="monotone" dataKey="tiLe" name="Chuyên cần" stroke="var(--ax-secondary)" strokeWidth={2.5} dot={{ r: 3 }} />
            </LineChart>
        </ResponsiveContainer>
    )
}
