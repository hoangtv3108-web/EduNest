import Brand from './Brand'

export default function AuthLayout({ title, subtitle, children, footer }) {
    return (
        <main className="auth-page">
            <div className="auth-main">
                <div><Brand /></div>
                <section className="auth-card">
                    <h1>{title}</h1>
                    {subtitle && <p className="muted">{subtitle}</p>}
                    {children}
                    {footer && <p className="auth-footer">{footer}</p>}
                </section>
            </div>
            <div className="auth-visual">
                <div className="auth-art" aria-hidden="true">
                    <img className="auth-art-core" src="/edunest-mark.svg" alt="" width="144" height="144" />
                </div>
                <strong>Không gian quản lý trung tâm</strong>
            </div>
        </main>
    )
}
