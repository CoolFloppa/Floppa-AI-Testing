import { useState, useEffect } from 'react';
import { auth } from './firebase';
import { onAuthStateChanged, User } from 'firebase/auth';
import type { Message } from './types';
import Login from './Login';
import ChatApp from './ChatApp';
import { Loader2 } from 'lucide-react';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUser(user);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  if (loading) {
     return (
       <div className="flex flex-col h-screen bg-[#FEF3E2] items-center justify-center">
          <Loader2 className="w-12 h-12 text-[#FF8343] animate-spin" />
       </div>
     );
  }

  if (!user) {
     return <Login />;
  }

  return <ChatApp />;
}

