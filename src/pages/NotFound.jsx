import { Link } from 'react-router-dom';
import { EmptyState } from '../components/ui/States';

export default function NotFound() {
  return (
    <EmptyState
      title="Page not found"
      text="The page you are looking for does not exist."
      action={<Link to="/" className="btn-primary">Go to Dashboard</Link>}
    />
  );
}
