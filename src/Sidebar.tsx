import { useState } from 'react';
import { Plus, Trash2, LogOut, Menu, Search } from 'lucide-react';
import { auth, logout } from './firebase';

interface Chat {
  id: string;
  title: string;
  updatedAt: number;
}

interface SidebarProps {
  chats: Chat[];
  currentChatId: string | null;
  onSelectChat: (id: string) => void;
  onNewChat: () => void;
  onDeleteChat: (id: string) => void;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
}

export default function Sidebar({ chats, currentChatId, onSelectChat, onNewChat, onDeleteChat, isOpen, setIsOpen }: SidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredChats = chats.filter(chat => 
    chat.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-gray-900/50 z-20 md:hidden"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside 
        className={`fixed md:relative w-72 bg-[#FF8343] p-6 flex flex-col gap-6 text-white md:rounded-r-[40px] z-30 h-full shadow-[10px_0_30px_rgba(255,131,67,0.2)] transition-transform duration-300 ${isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}
      >
        <div className="text-center py-2 flex flex-col items-center shrink-0">
           <div className="w-24 h-24 bg-white rounded-full border-[6px] border-[#FF9F6B] overflow-hidden shadow-inner flex items-center justify-center mb-4">
              <img src="https://static.wikia.nocookie.net/raise-a-floppa-roblox/images/b/b1/Pet_floppa.png/revision/latest/thumbnail/width/360/height/360?cb=20220514210235" referrerPolicy="no-referrer" alt="Floppa" className="w-full h-full object-cover" />
           </div>
           <h2 className="text-xl font-extrabold text-white">Gosha Mode</h2>
           <p className="text-[10px] font-bold opacity-80 uppercase tracking-wider">{auth.currentUser?.email || 'Serial Number: 001-CEMENT'}</p>
        </div>

        <button 
          onClick={() => { onNewChat(); setIsOpen(false); }}
          className="bg-white text-[#FF8343] font-black py-4 px-6 rounded-[20px] shadow-[0_6px_0px_#D9692D] flex flex-row items-center justify-center gap-2 hover:-translate-y-1 active:translate-y-1 active:shadow-[0_2px_0px_#D9692D] transition-all"
        >
          <Plus size={20} />
          <span>NEW CHAT</span>
        </button>

        <div className="relative mt-2 mb-2 shrink-0">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-white/70">
            <Search size={16} />
          </div>
          <input
            type="text"
            className="w-full bg-white/20 border-2 border-white/30 rounded-[16px] py-2 pl-9 pr-4 text-sm font-bold text-white placeholder-white/70 focus:outline-none focus:border-white transition-colors"
            placeholder="Search chats..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="flex-1 overflow-y-auto flex flex-col gap-3 min-h-0">
          <p className="text-[10px] font-black uppercase tracking-widest opacity-70 mb-1 shrink-0">Past Conversations</p>
          {filteredChats.map(chat => (
            <div 
              key={chat.id}
              onClick={() => { onSelectChat(chat.id); setIsOpen(false); }}
              className={`p-4 rounded-[20px] border-2 cursor-pointer flex justify-between items-center group transition-colors ${currentChatId === chat.id ? 'bg-white text-[#FF8343] border-white' : 'bg-white/20 border-white/30 hover:bg-white/30'}`}
            >
              <div className="flex flex-col truncate pr-2">
                <span className="font-black text-sm truncate">{chat.title}</span>
                <span className="text-[9px] opacity-80 uppercase tracking-wider">{new Date(chat.updatedAt).toLocaleDateString()}</span>
              </div>
              <button 
                onClick={(e) => { e.stopPropagation(); onDeleteChat(chat.id); }}
                className={`p-2 rounded-full ${currentChatId === chat.id ? 'text-[#FF8343] hover:bg-orange-100' : 'text-white hover:bg-black/20'} opacity-0 group-hover:opacity-100 transition-opacity`}
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
          {chats.length > 0 && filteredChats.length === 0 && (
             <p className="text-xs font-bold opacity-70 text-center py-4">No matching chats found.</p>
          )}
          {chats.length === 0 && (
             <p className="text-xs font-bold opacity-70 text-center py-4">No flopping recorded yet.</p>
          )}
        </div>

        <div className="mt-auto pt-4 shrink-0">
           <button 
             onClick={logout}
             className="w-full flex items-center justify-center gap-2 py-3 rounded-[20px] bg-black/10 hover:bg-black/20 font-bold transition-colors text-sm"
           >
             <LogOut size={16} />
             Log Out
           </button>
        </div>
      </aside>
    </>
  );
}
