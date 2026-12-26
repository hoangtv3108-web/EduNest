import { Link } from 'react-router-dom'

export default function Brand({ to = '/' }) {
    return (
        <Link to={to} className="brand" aria-label="EduNest">
            <img className="brand-mark" src="/edunest-mark.svg" alt="" width="36" height="36" />
            <span className="ax-label">EduNest</span>
        </Link>
    )
}

