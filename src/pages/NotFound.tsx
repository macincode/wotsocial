import {Link } from 'react-router-dom';
import Footer from '../components/Footer';
import {FileQuestionMark, LayoutGrid, House} from 'lucide-react';
export function NotFound()
{
    return (
        <div >
        <div className="flex flex-col items-center justify-center h-screen">
         <FileQuestionMark className="w-25 h-25"/>   
        <h1 className="text-4xl font-bold mt-4">404 - Page Not Found</h1>
        <p className="text-lg mt-4">The page you are looking for does not exist.</p>
        
        <div className="flex gap-4 mt-3"> 
            
        <Link to="/" className="btn " > <House className="w-10 h-10"/>Go to Home</Link>
        <Link to="/dashboard" className="btn btn:hover "><LayoutGrid className="w-10 h-10"/>Go to Dashboard</Link>
        </div>
        </div>
        <Footer />
        </div>
    );
}
