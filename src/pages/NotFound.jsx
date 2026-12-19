import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="center-page">
      <div className="card narrow">
        <h1>Page not found</h1>
        <p className="muted">The page you opened does not exist.</p>
        <Link className="btn btn-primary" to="/">Go to my dashboard</Link>
      </div>
    </div>
  );
}
