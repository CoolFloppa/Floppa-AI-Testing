import { useState, useEffect } from 'react';
import { signInWithGoogle } from './firebase';
import { Loader2 } from 'lucide-react';

export default function Login() {
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = async () => {
    setIsLoading(true);
    try {
      await signInWithGoogle();
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-screen items-center justify-center bg-[#FEF3E2] text-gray-900 font-sans p-6">
      <div className="bg-white p-10 rounded-[40px] shadow-[0_15px_0px_#E6D5C1] border-[4px] border-[#FF8343] max-w-md w-full text-center flex flex-col items-center">
        <div className="w-24 h-24 bg-[#FF8343] rounded-full flex items-center justify-center shadow-inner mb-6 overflow-hidden">
          <img src="https://static.wikia.nocookie.net/raise-a-floppa-roblox/images/b/b1/Pet_floppa.png/revision/latest/thumbnail/width/360/height/360?cb=20220514210235" referrerPolicy="no-referrer" alt="Floppa" className="w-full h-full object-cover" />
        </div>
        <h1 className="text-4xl font-black text-[#FF8343] tracking-tighter leading-none mb-2 mt-4">FLOPPA.AI</h1>
        <p className="font-bold text-gray-600 mb-8 max-w-xs">Log in to consult the majestic caracal and access your dumpling requests.</p>
        
        <button
          onClick={handleLogin}
          disabled={isLoading}
          className="w-full bg-[#179BAE] text-white border-none py-4 px-8 rounded-[40px] font-extrabold text-xl cursor-pointer transition-transform hover:scale-105 active:scale-95 shadow-[0_6px_0px_#0E6B78] flex justify-center items-center gap-3 disabled:opacity-70 disabled:hover:scale-100"
        >
          {isLoading ? (
            <Loader2 className="w-6 h-6 animate-spin" />
          ) : (
            <>Sign in with Google</>
          )}
        </button>
      </div>
    </div>
  );
}
