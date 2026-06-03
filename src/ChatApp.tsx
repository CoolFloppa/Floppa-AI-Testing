import { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import { Send, Loader2, Menu, Settings, MonitorPlay } from 'lucide-react';
import { Message } from './types';
import Sidebar from './Sidebar';
import SettingsModal from './SettingsModal';
import { db, auth, handleFirestoreError, OperationType } from './firebase';
import { collection, query, where, orderBy, onSnapshot, addDoc, serverTimestamp, setDoc, doc, deleteDoc, Timestamp } from 'firebase/firestore';

export default function ChatApp() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [chats, setChats] = useState<any[]>([]);
  const [currentChatId, setCurrentChatId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [canvasOpen, setCanvasOpen] = useState(false);
  const [apps, setApps] = useState<any[]>([]);
  const bottomRef = useRef<HTMLDivElement>(null);

  const latestMessageWithCode = [...messages].reverse().find(m => m.role === 'floppa' && m.content.includes('```html'));
  let latestCode = '';
  if (latestMessageWithCode) {
    const match = latestMessageWithCode.content.match(/```html\n([\s\S]*?)```/);
    if (match) latestCode = match[1];
  }

  const iframeSrcDoc = `
    <!DOCTYPE html>
    <html>
    <head>
      <script>
        window.onerror = function(msg, url, line, col, error) {
           window.parent.postMessage({ type: 'floppa-error', error: msg }, '*');
           return true; 
        };
      </script>
    </head>
    <body style="margin:0; padding:16px; font-family: sans-serif;">
      ${latestCode}
    </body>
    </html>
  `;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const submitMessage = async (textToSend: string) => {
    if (!textToSend.trim() || isLoading || !auth.currentUser) return;
    setIsLoading(true);

    const tmpId = Date.now().toString();
    const userMessage: Message = { id: tmpId, role: 'user', content: textToSend };
    
    // Optimistic UI for new chat
    if (!currentChatId) {
       setMessages([userMessage]);
    }

    try {
      let chatId = currentChatId;
      
      if (!chatId) {
         const newChatRef = doc(collection(db, 'chats'));
         chatId = newChatRef.id;
         await setDoc(newChatRef, {
           userId: auth.currentUser.uid,
           title: textToSend.slice(0, 40) + (textToSend.length > 40 ? '...' : ''),
           createdAt: serverTimestamp(),
           updatedAt: serverTimestamp()
         });
         setCurrentChatId(chatId);
      }

      // Save user message
      const userMsgRef = doc(collection(db, `chats/${chatId}/messages`));
      await setDoc(userMsgRef, {
        id: userMsgRef.id,
        role: 'user',
        content: textToSend,
        userId: auth.currentUser.uid,
        createdAt: serverTimestamp()
      });

      // Update chat
      await setDoc(doc(db, 'chats', chatId), {
        userId: auth.currentUser.uid,
        title: chats.find(c => c.id === chatId)?.title || textToSend.slice(0, 40),
        updatedAt: serverTimestamp()
      }, { merge: true });

      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [...messages, userMessage].map(m => ({
            role: m.role,
            content: m.content
          })),
          connectedApps: apps.map(a => ({ appName: a.appName, description: a.description, appUrl: a.appUrl }))
        })
      });

      if (!response.ok) {
        throw new Error('Failed to get response from server: ' + response.statusText);
      }

      const data = await response.json();
      
      const floppaMsgRef = doc(collection(db, `chats/${chatId}/messages`));
      await setDoc(floppaMsgRef, {
        id: floppaMsgRef.id,
        role: 'floppa',
        content: data.result,
        userId: auth.currentUser.uid,
        createdAt: serverTimestamp()
      });

    } catch (error: any) {
      console.error("Error communicating with Floppa or DB:", error);
      
      const errorMessage = error.message === 'Failed to fetch' 
        ? 'Failed to connect to the server. Please check your internet connection or try again.'
        : error.message || 'An unknown error occurred.';
        
      setMessages(prev => [...prev, {
        id: Date.now().toString(),
        role: 'floppa',
        content: `*hiss* Something went wrong: ${errorMessage}`
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const handleMessage = (e: MessageEvent) => {
      if (e.data?.type === 'floppa-error' && canvasOpen && !isLoading) {
         submitMessage(`[Canvas Error]: ${e.data.error}\n*Hisses aggressively*`);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [canvasOpen, messages, currentChatId, isLoading]);

  // Handle OAuth Redirect processing
  useEffect(() => {
    const handleOauthCallback = async () => {
      if (!auth.currentUser) return;
      
      const isPopup = typeof window !== 'undefined' && window.opener != null;
      
      const pendingStr = localStorage.getItem('pendingOauthApp');
      if (!pendingStr) return;
      
      try {
         // Optionally you could check the URL search params for error/code:
         // const urlParams = new URLSearchParams(window.location.search);
         
         const appData = JSON.parse(pendingStr);
         const newAppRef = doc(collection(db, 'apps'));
         await setDoc(newAppRef, {
            ...appData,
            userId: auth.currentUser.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
         });
         localStorage.removeItem('pendingOauthApp');
         
         if (isPopup) {
            window.opener.postMessage({ type: 'OAUTH_SUCCESS' }, '*');
            window.close();
         } else {
            setSettingsOpen(true);
            // Clean URL
            if (window.history.replaceState) {
               const cleanUrl = window.location.protocol + "//" + window.location.host + window.location.pathname;
               window.history.replaceState({path: cleanUrl}, '', cleanUrl);
            }
         }
      } catch (e) {
         console.error("Error saving pending oauth app:", e);
         localStorage.removeItem('pendingOauthApp');
         if (isPopup) window.close();
      }
    };
    handleOauthCallback();
  }, [auth.currentUser]);

  // Load Apps
  useEffect(() => {
    if (!auth.currentUser) return;
    const q = query(collection(db, 'apps'), where('userId', '==', auth.currentUser.uid));
    const unsub = onSnapshot(q, (snapshot) => {
      const appList = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setApps(appList);
    }, (error) => {
      console.error(error);
    });
    return () => unsub();
  }, [auth.currentUser]);

  // Load Chats
  useEffect(() => {
    if (!auth.currentUser) return;
    
    const q = query(
      collection(db, 'chats'), 
      where('userId', '==', auth.currentUser.uid),
      orderBy('updatedAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const chatList = snapshot.docs.map(doc => {
         const data = doc.data();
         return {
            id: doc.id,
            title: data.title,
            updatedAt: data.updatedAt?.toMillis() || Date.now()
         };
      });
      setChats(chatList);
      if (chatList.length > 0 && !currentChatId) {
         setCurrentChatId(chatList[0].id);
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'chats');
    });

    return () => unsubscribe();
  }, [auth.currentUser]);

  // Load Messages for Current Chat
  useEffect(() => {
    if (!currentChatId || !auth.currentUser) {
       setMessages([]);
       return;
    }

    const q = query(
      collection(db, `chats/${currentChatId}/messages`),
      where('userId', '==', auth.currentUser.uid),
      orderBy('createdAt', 'asc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
       const msgs = snapshot.docs.map(doc => {
         const data = doc.data();
         return {
           id: data.id,
           role: data.role,
           content: data.content
         } as Message;
       });
       setMessages(msgs);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, `chats/${currentChatId}/messages`);
    });

    return () => unsubscribe();
  }, [currentChatId, auth.currentUser]);

  const handleNewChat = () => {
    setCurrentChatId(null);
    setMessages([]);
    setSidebarOpen(false);
  };

  const handleDeleteChat = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'chats', id));
      if (currentChatId === id) {
         setCurrentChatId(null);
         setMessages([]);
      }
    } catch (e) {
      handleFirestoreError(e, OperationType.DELETE, `chats/${id}`);
    }
  };



  return (
    <div className="flex h-screen bg-[#FEF3E2] text-gray-900 font-sans overflow-hidden">
      
      <Sidebar 
        chats={chats}
        currentChatId={currentChatId}
        onSelectChat={setCurrentChatId}
        onNewChat={handleNewChat}
        onDeleteChat={handleDeleteChat}
        isOpen={sidebarOpen}
        setIsOpen={setSidebarOpen}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="h-20 shrink-0 px-4 sm:px-10 flex items-center justify-between bg-white border-b-4 border-[#FADFA1] z-10 w-full relative">
          <div className="flex items-center gap-3">
            <button 
              className="md:hidden p-2 -ml-2 text-[#FF8343] hover:bg-orange-50 rounded-xl transition-colors"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu size={24} />
            </button>
            <div className="w-10 h-10 sm:w-12 sm:h-12 bg-[#FF8343] rounded-full flex items-center justify-center text-xl sm:text-2xl shadow-inner hidden xs:flex">
               <span className="origin-center transform select-none">🐾</span>
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-[#FF8343] tracking-tighter leading-none">FLOPPA.AI</h1>
              <p className="text-[10px] sm:text-xs text-[#FF8343]/80 font-bold uppercase hidden xs:block">Based on the Caracal Architecture</p>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-6">
             <div className="bg-gradient-to-tr from-[#4158D0] via-[#C850C0] to-[#FFCC70] px-3 sm:px-4 py-1.5 sm:py-2 rounded-full font-extrabold text-[8px] sm:text-[10px] text-white uppercase tracking-widest shadow-sm whitespace-nowrap">
               System: Fully Flopped
             </div>
              <button 
               onClick={() => setCanvasOpen(!canvasOpen)}
               className={`p-2 sm:p-2.5 ${canvasOpen ? 'bg-[#FF8343] text-white' : 'bg-gray-100 text-gray-600'} hover:bg-[#FF8343] hover:text-white rounded-xl transition-colors shadow-sm cursor-pointer`}
               title="Toggle Canvas"
             >
                <MonitorPlay size={20} />
             </button>
             <button 
               onClick={() => setSettingsOpen(true)}
               className="p-2 sm:p-2.5 bg-gray-100 text-gray-600 hover:bg-[#FF8343] hover:text-white rounded-xl transition-colors shadow-sm cursor-pointer"
             >
                <Settings size={20} />
             </button>
          </div>
        </header>

        {/* Chat Area & Canvas Panel */}
        <div className="flex-1 flex flex-row min-h-0 relative">
          
          {/* Chat Container */}
          <div className={`flex flex-col h-full transition-all ${canvasOpen ? 'w-1/2 border-r-4 border-[#FF8343] bg-[#FEF3E2]' : 'w-full bg-[#FEF3E2]'}`}>
            <main className="flex-1 overflow-y-auto p-4 sm:p-8 w-full max-w-4xl mx-auto flex flex-col gap-6">
              <SettingsModal isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} />
          {messages.length === 0 && !isLoading && (
             <div className="flex-1 flex items-center justify-center text-center px-4">
                 <div className="bg-white p-8 rounded-[40px] border-[3px] border-[#FF8343] shadow-[0_8px_0px_#E6D5C1] max-w-md">
                     <p className="font-black text-2xl text-gray-800 mb-2">Welcome to Floppa.AI</p>
                     <p className="text-gray-600 font-bold">Ask me about dumplings, ear tufts, or the daily life of a caracal.</p>
                 </div>
             </div>
          )}

          {messages.map((msg) => (
            <div 
              key={msg.id} 
              className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              style={{ animation: 'fadeIn 0.3s ease-out forwards' }}
            >
              {/* Bubble */}
              <div 
                className={`max-w-[90%] sm:max-w-[75%] px-5 py-4 text-base sm:text-lg leading-relaxed relative ${
                  msg.role === 'user' 
                    ? 'bg-[#179BAE] text-white rounded-[30px] rounded-br-[10px] shadow-[0_8px_0px_#0E6B78]' 
                    : 'bg-white rounded-[30px] shadow-[0_8px_0px_#E6D5C1] border-[3px] border-[#FF8343] text-gray-800'
                }`}
              >
                {msg.role === 'user' ? (
                  <p className="whitespace-pre-wrap break-words font-bold">{msg.content}</p>
                ) : (
                  <>
                    <div className="markdown-body prose prose-p:font-bold prose-p:text-gray-800 prose-p:leading-relaxed prose-pre:bg-gray-100 prose-pre:border prose-pre:border-gray-200 max-w-none">
                      <ReactMarkdown>{msg.content}</ReactMarkdown>
                    </div>
                    <span className="text-[10px] font-bold text-[#FF8343] mt-3 block uppercase tracking-wider">
                      Floppa • {new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                    </span>
                  </>
                )}
              </div>
              {msg.role === 'user' && (
                <span className="text-[10px] font-bold opacity-60 mt-4 px-2 block uppercase tracking-wider">
                  You • {new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                </span>
              )}
            </div>
          ))}
          
          {isLoading && (
            <div className="flex flex-col items-start" style={{ animation: 'fadeIn 0.3s ease-out forwards' }}>
              <div className="bg-white rounded-[30px] shadow-[0_8px_0px_#E6D5C1] border-[3px] border-[#FF8343] px-5 py-4 flex items-center gap-3">
                <Loader2 className="w-5 h-5 animate-spin text-[#179BAE]" />
                <span className="text-lg font-bold text-gray-800 italic">Calculating... Ear hissing engaged...</span>
              </div>
            </div>
          )}
          <div ref={bottomRef} className="h-4" />
        </main>
    
        {/* Input Area */}
            <div className="p-4 sm:p-8 bg-gradient-to-t from-[#FEF3E2] via-[#FEF3E2] to-transparent shrink-0 w-full max-w-4xl mx-auto z-10 pt-10">
              <div className="bg-white rounded-[50px] p-2 pl-4 sm:pl-6 flex items-center border-[4px] border-[#FF8343] gap-2 sm:gap-3 shadow-[0_10px_0px_#FADFA1] relative mb-2">
                <input
                  type="text"
                  className="border-none flex-grow text-base sm:text-lg outline-none font-bold text-[#FF8343] placeholder-[#FF8343]/50 bg-transparent min-w-0"
                  placeholder="What is your wisdom, Big Cat?"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') { submitMessage(input); setInput(''); }
                  }}
                  disabled={isLoading}
                />
                <button
                  onClick={() => { submitMessage(input); setInput(''); }}
                  disabled={!input.trim() || isLoading}
                  className="bg-[#FF8343] text-white border-none py-2.5 sm:py-3 px-6 sm:px-8 rounded-[40px] font-extrabold text-base sm:text-lg cursor-pointer transition-transform hover:scale-105 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                >
                  FLOP
                </button>
              </div>
            </div>
          </div>
          
          {/* Canvas Panel */}
          {canvasOpen && (
             <div className="w-1/2 h-full flex flex-col bg-white overflow-hidden relative">
               <div className="p-4 bg-gray-100 border-b-4 border-[#FF8343] font-black text-[#FF8343] text-sm flex items-center justify-between uppercase tracking-widest shrink-0">
                  <div className="flex items-center gap-2">
                    <MonitorPlay size={18} />
                    <span>Floppa Canvas Engine</span>
                  </div>
                  {!latestCode ? (
                     <span className="text-orange-400 text-[10px] bg-orange-100 px-2 py-1 rounded-md">Waiting for Code...</span>
                  ) : (
                     <div className="flex items-center gap-1">
                        <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                        <span className="text-green-600 text-[10px] bg-green-100 px-2 py-1 rounded-md">Rendered</span>
                     </div>
                  )}
               </div>
               <iframe 
                 className="flex-1 w-full border-none bg-white"
                 srcDoc={iframeSrcDoc}
                 sandbox="allow-scripts allow-same-origin allow-forms allow-modals"
                 title="Floppa Canvas"
               />
             </div>
          )}
        </div>
      </div>
      
      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
