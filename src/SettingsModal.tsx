import { useState, useEffect } from 'react';
import { db, auth, handleFirestoreError, OperationType } from './firebase';
import { collection, query, where, onSnapshot, addDoc, serverTimestamp, setDoc, doc, deleteDoc } from 'firebase/firestore';
import { X, Plus, Trash2, Link } from 'lucide-react';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function SettingsModal({ isOpen, onClose }: SettingsModalProps) {
  const [apps, setApps] = useState<any[]>([]);
  const [appName, setAppName] = useState('');
  const [description, setDescription] = useState('');
  const [appUrl, setAppUrl] = useState('');
  const [authType, setAuthType] = useState('OAuth');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showOauth, setShowOauth] = useState(false);
  const [pendingApp, setPendingApp] = useState<any>(null);

  useEffect(() => {
    if (!isOpen || !auth.currentUser) return;
    const q = query(collection(db, 'apps'), where('userId', '==', auth.currentUser.uid));
    const unsub = onSnapshot(q, (snapshot) => {
      const appList = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setApps(appList);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'apps');
    });
    return () => unsub();
  }, [isOpen, auth.currentUser]);

  if (!isOpen) return null;

  const handleCreate = async () => {
    if (!appName.trim() || !appUrl.trim() || !auth.currentUser) return;
    
    if (authType === 'OAuth') {
      const appData = { appName: appName.trim(), description: description.trim(), appUrl: appUrl.trim(), authType };
      localStorage.setItem('pendingOauthApp', JSON.stringify(appData));
      
      const currentUrl = window.location.origin + window.location.pathname;
      let targetUrl = '';
      try {
         const url = new URL(appUrl.trim());
         url.searchParams.append('redirect_uri', currentUrl);
         targetUrl = url.toString();
      } catch (e) {
         targetUrl = `${appUrl.trim()}?redirect_uri=${encodeURIComponent(currentUrl)}`;
      }
      
      const authWindow = window.open(targetUrl, 'oauth_popup', 'width=600,height=700');
      if (!authWindow) {
         alert('Please allow popups to connect your account.');
      }
      return;
    }

    await saveApp({ appName: appName.trim(), description: description.trim(), appUrl: appUrl.trim(), authType });
  };

  const saveApp = async (appData: any) => {
    setIsSubmitting(true);
    try {
      const newAppRef = doc(collection(db, 'apps'));
      await setDoc(newAppRef, {
        userId: auth.currentUser!.uid,
        ...appData,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      setAppName('');
      setDescription('');
      setAppUrl('');
      setAuthType('OAuth');
    } catch (e) {
      handleFirestoreError(e, OperationType.CREATE, 'apps');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'apps', id));
    } catch (e) {
      handleFirestoreError(e, OperationType.DELETE, `apps/${id}`);
    }
  };

  return (
    <>
      <div className="fixed inset-0 bg-gray-900/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
        <div className="bg-[#FEF3E2] w-full max-w-2xl rounded-[40px] shadow-[0_15px_0px_#E6D5C1] border-[4px] border-[#FF8343] flex flex-col max-h-[90vh]">
          <div className="flex items-center justify-between p-6 sm:px-8 border-b-4 border-[#FF8343] bg-white rounded-t-[36px]">
            <h2 className="text-2xl font-black text-[#FF8343] uppercase tracking-wider">Settings & Connected Apps</h2>
            <button onClick={onClose} className="text-gray-400 hover:text-[#FF8343] transition-colors p-2 hover:bg-orange-50 rounded-full">
               <X size={24} />
            </button>
          </div>
          
          <div className="p-6 sm:p-8 overflow-y-auto flex-1 flex flex-col gap-8">
            <div>
              <h3 className="text-sm font-black uppercase text-gray-500 mb-4 tracking-widest">Connect New App</h3>
              <div className="bg-white p-6 rounded-[30px] border-2 border-gray-200 flex flex-col gap-4 shadow-sm">
                <input 
                   className="w-full bg-gray-50 border-2 border-gray-200 rounded-2xl px-4 py-3 font-bold text-gray-800 focus:outline-none focus:border-[#FF8343] transition-colors"
                   placeholder="App Name*" 
                   value={appName} 
                   onChange={e => setAppName(e.target.value)}
                />
                <input 
                   className="w-full bg-gray-50 border-2 border-gray-200 rounded-2xl px-4 py-3 font-bold text-gray-800 focus:outline-none focus:border-[#FF8343] transition-colors"
                   placeholder="Description (Optional)" 
                   value={description} 
                   onChange={e => setDescription(e.target.value)}
                />
                <input 
                   className="w-full bg-gray-50 border-2 border-gray-200 rounded-2xl px-4 py-3 font-bold text-gray-800 focus:outline-none focus:border-[#FF8343] transition-colors"
                   placeholder="App URL*" 
                   value={appUrl} 
                   onChange={e => setAppUrl(e.target.value)}
                />
                <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between mt-2">
                   <div className="flex items-center gap-3 w-full sm:w-auto">
                     <label className="font-bold text-gray-600 text-sm whitespace-nowrap">Auth Type:</label>
                     <select 
                       className="bg-gray-50 border-2 border-gray-200 rounded-xl px-3 py-2 font-bold text-gray-800 focus:outline-none focus:border-[#179BAE] cursor-pointer outline-none w-full sm:w-auto"
                       value={authType} 
                       onChange={e => setAuthType(e.target.value)}
                     >
                        <option value="OAuth">OAuth</option>
                        <option value="No Auth">No Auth</option>
                        <option value="Mixed">Mixed</option>
                     </select>
                   </div>
                   <button 
                     onClick={handleCreate}
                     disabled={isSubmitting || !appName.trim() || !appUrl.trim()}
                     className="bg-[#179BAE] text-white py-3 px-6 rounded-2xl font-extrabold hover:-translate-y-1 active:translate-y-0 transition-all shadow-[0_4px_0px_#0E6B78] disabled:opacity-50 flex items-center gap-2 w-full sm:w-auto justify-center"
                   >
                     <Plus size={18} />
                     CREATE APP
                   </button>
                </div>
              </div>
            </div>

            <div>
               <h3 className="text-sm font-black uppercase text-gray-500 mb-4 tracking-widest">Active Connections</h3>
               {apps.length === 0 ? (
                  <div className="text-center py-8 text-gray-500 font-bold bg-white/50 rounded-[30px] border-2 border-dashed border-gray-300">
                    <p>No apps connected yet.</p>
                    <p className="text-xs opacity-70 mt-1">Connect an app to extend Floppa's capabilities.</p>
                  </div>
               ) : (
                  <div className="flex flex-col gap-4">
                    {apps.map(app => (
                       <div key={app.id} className="bg-white p-5 rounded-[24px] border-2 border-[#179BAE]/30 flex items-center justify-between gap-4 group">
                          <div className="flex items-start gap-4 overflow-hidden">
                             <div className="w-10 h-10 shrink-0 bg-[#179BAE]/10 rounded-xl flex items-center justify-center text-[#179BAE]">
                                <Link size={20} />
                             </div>
                             <div className="flex flex-col min-w-0">
                                <span className="font-black text-gray-800 truncate text-lg">{app.appName}</span>
                                {app.description && <span className="text-xs font-bold text-gray-500 truncate">{app.description}</span>}
                                <div className="flex items-center gap-2 mt-1.5">
                                  <span className="px-2 py-0.5 bg-gray-100 rounded-md text-[10px] font-bold text-gray-600 uppercase tracking-widest">{app.authType}</span>
                                  <span className="text-[10px] font-bold text-[#FF8343] truncate">{app.appUrl}</span>
                                </div>
                             </div>
                          </div>
                          <button 
                            onClick={() => handleDelete(app.id)}
                            className="p-3 bg-red-50 text-red-500 rounded-xl hover:bg-red-500 hover:text-white transition-colors shrink-0"
                            title="Remove Connection"
                          >
                            <Trash2 size={18} />
                          </button>
                       </div>
                    ))}
                  </div>
               )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
