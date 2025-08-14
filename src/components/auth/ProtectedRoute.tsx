import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
    const { user } = useAuth();
    const location = useLocation();

    if (!user) {
        // Redirect to signin while saving the attempted URL
        return <Navigate to="/signin" state={{ from: location }} replace />;
    }

    return children;
};
