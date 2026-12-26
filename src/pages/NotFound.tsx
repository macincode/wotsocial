import {Link } from 'react-router-dom';
import Footer from '../components/Footer';
import {FileQuestionMark} from 'lucide-react';
export function NotFound()
{
    return (
        <div >
        <div className="flex flex-col items-center justify-center h-screen">
         <FileQuestionMark className="w-25 h-25"/>   
        <h1 className="text-4xl font-bold mt-4">404 - Page Not Found</h1>
        <p className="text-lg mt-4">The page you are looking for does not exist.</p>
        
        <div className="flex gap-2"> 
        <p className="rounded-md text-accent hover:text-accent-hover hover:bg-accent-sunk border border-line px-4 py-2 mt-2 "><Link to="/">Go to Home</Link></p>
        <p className="rounded-md text-accent hover:text-accent-hover hover:bg-accent-sunk border border-line px-4 py-2 mt-2 "><Link to="/dashboard" >Go to Dashboard</Link></p>
        </div>
        </div>
        <Footer />
        </div>
    )
}
